import React, { useMemo, useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { FileDown } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { formatMoneyWhole } from '../utils/formatters';
import { formatMoneyFit } from '../utils/money';
import { BottomSheet, FormLabel } from '../ui/blocks';
import { Button, Chip, ChipRow, StatRow, StatTile } from '../ui/components';
import { usePrivacy } from '../ui/features';
import { T, useUI } from '../ui/theme';

type ExportRange = 'mes' | 'pasado' | 'anio' | 'todo';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

interface ExportCsvSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function ExportCsvSheet({ visible, onClose }: ExportCsvSheetProps) {
  const { c } = useUI();
  const { hidden, mask } = usePrivacy();
  const { transactions, accountMap, categoryMap, userProfile } = useFinance();
  const [range, setRange] = useState<ExportRange>('mes');
  const [exporting, setExporting] = useState(false);

  const cur = userProfile.currency || 'USD';

  const { currentMonthYM, prevMonthYM, currentYear, todayStr } = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const prev = new Date(y, m - 2, 1);
    return {
      currentMonthYM: `${y}-${String(m).padStart(2, '0')}`,
      prevMonthYM: `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`,
      currentYear: String(y),
      todayStr: `${y}-${String(m).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    };
  }, []);

  const filteredTxs = useMemo(() => {
    const list = transactions.filter((t) => {
      if (!t.date) return false;
      if (range === 'mes') return t.date.startsWith(currentMonthYM);
      if (range === 'pasado') return t.date.startsWith(prevMonthYM);
      if (range === 'anio') return t.date.startsWith(currentYear);
      return true;
    });
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, range, currentMonthYM, prevMonthYM, currentYear]);

  const stats = useMemo(() => {
    let expenses = 0;
    let income = 0;
    for (const tx of filteredTxs) {
      if (tx.type === 'expense') expenses += tx.amount + (tx.fee || 0);
      else if (tx.type === 'income') income += tx.amount;
    }
    return { count: filteredTxs.length, expenses, income };
  }, [filteredTxs]);

  const handleExportCsv = async () => {
    if (exporting || filteredTxs.length === 0) return;
    setExporting(true);
    try {
      const header = [
        'fecha',
        'tipo',
        'descripción',
        'categoría',
        'cuenta',
        'lo guarda',
        'monto',
        'comisión',
        'moneda',
      ].join(',');

      const rows = filteredTxs.map((tx) => {
        const acc = accountMap.get(tx.accountId);
        const destAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
        const cat = categoryMap.get(tx.categoryId);
        const tipoLabel =
          tx.type === 'income' ? 'Ingreso' : tx.type === 'transfer' ? 'Transferencia' : 'Gasto';
        const catLabel = tx.type === 'transfer' ? 'Transferencia' : cat?.name || 'General';
        const accLabel =
          tx.type === 'transfer' && destAcc
            ? `${acc?.name || ''} → ${destAcc.name}`
            : acc?.name || '';
        const moneda = acc?.currency || cur;

        return [
          escapeCsvCell(tx.date),
          escapeCsvCell(tipoLabel),
          escapeCsvCell(tx.description),
          escapeCsvCell(catLabel),
          escapeCsvCell(accLabel),
          escapeCsvCell(acc?.holderName || ''),
          escapeCsvCell(tx.amount.toFixed(2)),
          escapeCsvCell((tx.fee || 0).toFixed(2)),
          escapeCsvCell(moneda),
        ].join(',');
      });

      const csvWithBom = `\uFEFF${header}\r\n${rows.join('\r\n')}`;
      const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;

      if (baseDir) {
        const fileName = `PerkWallet_Movimientos_${range}_${todayStr}.csv`;
        const fileUri = `${baseDir}${fileName}`;
        await FileSystem.writeAsStringAsync(fileUri, csvWithBom, {
          encoding: FileSystem.EncodingType.UTF8,
        });

        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/csv',
            dialogTitle: 'Exportar movimientos CSV',
            UTI: 'public.comma-separated-values-text',
          });
          onClose();
          return;
        }
      }

      await Share.share({
        title: `PerkWallet_Movimientos_${range}_${todayStr}.csv`,
        message: csvWithBom,
      });
      onClose();
    } catch {
      Alert.alert('Error al exportar', 'No se pudo generar el archivo CSV.');
    } finally {
      setExporting(false);
    }
  };

  if (!visible) return null;

  return (
    <BottomSheet
      visible={visible}
      title="Exportar movimientos"
      onClose={onClose}
      footer={
        <Button
          label={exporting ? 'Generando CSV...' : 'Exportar CSV'}
          icon={FileDown}
          height={56}
          disabled={exporting || filteredTxs.length === 0}
          onPress={handleExportCsv}
        />
      }
    >
      <View style={{ gap: 8 }}>
        <FormLabel>Periodo</FormLabel>
        <ChipRow>
          <Chip label="Este mes" active={range === 'mes'} onPress={() => setRange('mes')} />
          <Chip label="Mes pasado" active={range === 'pasado'} onPress={() => setRange('pasado')} />
          <Chip label="Este año" active={range === 'anio'} onPress={() => setRange('anio')} />
          <Chip label="Todo" active={range === 'todo'} onPress={() => setRange('todo')} />
        </ChipRow>
      </View>

      {(() => {
        const expFull = formatMoneyWhole(stats.expenses, cur);
        const expShort = formatMoneyFit(stats.expenses, cur);
        const incFull = formatMoneyWhole(stats.income, cur);
        const incShort = formatMoneyFit(stats.income, cur);
        return (
          <StatRow>
            <StatTile label="Movimientos" value={String(stats.count)} />
            <StatTile
              label="Gastos"
              value={mask(expShort)}
              hint={expShort !== expFull && !hidden ? expFull : undefined}
              valueColor={c.danger}
            />
            <StatTile
              label="Ingresos"
              value={mask(incShort)}
              hint={incShort !== incFull && !hidden ? incFull : undefined}
              valueColor={c.primary}
            />
          </StatRow>
        );
      })()}

      <Text style={[T.caption, { color: c.textSecondary, lineHeight: 18 }]}>
        El archivo incluye fecha, tipo, descripción, categoría, cuenta, monto, comisión y moneda. Se
        abre en Excel o Google Sheets.
      </Text>
    </BottomSheet>
  );
}

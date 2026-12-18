import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFinance } from '../context/FinanceContext';
import { Avatar, Button, FormInput, FormRow, ListGroup } from '../ui/components';
import { BottomSheet } from '../ui/blocks';
import { AvatarPicker } from '../ui/features';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenOnboarding?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ visible, onClose }) => {
  const { userProfile, updateUserProfile } = useFinance();

  const [editName, setEditName] = useState(userProfile.name || '');
  const [editEmail, setEditEmail] = useState(userProfile.email || '');
  const [editPhone, setEditPhone] = useState(userProfile.phone || '');

  useEffect(() => {
    if (visible) {
      setEditName(userProfile.name || '');
      setEditEmail(userProfile.email || '');
      setEditPhone(userProfile.phone || '');
    }
  }, [visible, userProfile.name, userProfile.email, userProfile.phone]);

  const handlePickAvatar = () => {
    Alert.alert('Foto de perfil', 'Elige una opción para tu avatar:', [
      {
        text: 'Elegir de galería',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.8,
            });
            if (!res.canceled && res.assets && res.assets.length > 0) {
              await updateUserProfile({ avatarUri: res.assets[0].uri });
            }
          } catch {
            Alert.alert('Error', 'No se pudo acceder a las fotos.');
          }
        },
      },
      ...(userProfile.avatarUri
        ? [
            {
              text: 'Quitar foto',
              style: 'destructive' as const,
              onPress: async () => {
                await updateUserProfile({ avatarUri: '' });
              },
            },
          ]
        : []),
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const handleSave = async () => {
    const cleanName = editName.trim();
    const cleanEmail = editEmail.trim();
    await updateUserProfile({
      name: cleanName,
      email: cleanEmail,
      phone: editPhone.trim(),
      isLogged: Boolean(cleanName || cleanEmail),
    });
    onClose();
  };

  if (!visible) return null;

  const initial = (editName.trim() || userProfile.name.trim() || 'P').charAt(0).toUpperCase();

  return (
    <BottomSheet
      visible={visible}
      title="Perfil"
      onClose={onClose}
      footer={<Button label="Guardar" height={56} onPress={handleSave} />}
    >
      <AvatarPicker
        initial={initial}
        photo={userProfile.avatarUri ? <Avatar uri={userProfile.avatarUri} initial={initial} size={88} /> : undefined}
        onPress={handlePickAvatar}
      />

      <ListGroup>
        <FormRow label="Nombre">
          <FormInput
            placeholder="Tu nombre"
            value={editName}
            onChangeText={setEditName}
          />
        </FormRow>
        <FormRow label="Correo">
          <FormInput
            placeholder="Opcional"
            keyboardType="email-address"
            autoCapitalize="none"
            value={editEmail}
            onChangeText={setEditEmail}
          />
        </FormRow>
        <FormRow label="Teléfono">
          <FormInput
            placeholder="Opcional"
            keyboardType="phone-pad"
            value={editPhone}
            onChangeText={setEditPhone}
          />
        </FormRow>
      </ListGroup>
    </BottomSheet>
  );
};

/** Ruta /diseno: muestra el diseño exacto con datos de ejemplo solo en __DEV__. */
import React from 'react';
import { Redirect } from 'expo-router';
import DisenoReferencia from '../src/ui/DisenoReferencia';

export default function DisenoRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <DisenoReferencia />;
}

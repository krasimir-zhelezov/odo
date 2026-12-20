import { Ionicons } from '@expo/vector-icons';
import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, haptic, T } from '@/components/ui';
import { t as tr } from '@/lib/i18n';
import { parseReceiptQr, type Receipt } from '@/lib/receipt';

/** Full-screen camera that reads the QR code on a Bulgarian fiscal receipt. */
export function ReceiptScanner({ visible, onClose, onScanned }: { visible: boolean; onClose: () => void; onScanned: (r: Receipt) => void }) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [wrongCode, setWrongCode] = useState(false);
  const done = useRef(false);
  const lastWrong = useRef('');

  const onCode = ({ data }: BarcodeScanningResult) => {
    if (done.current) return;
    const r = parseReceiptQr(data);
    if (!r) {
      // Some other QR code: say so once, keep looking.
      if (lastWrong.current !== data) {
        lastWrong.current = data;
        haptic('warning');
        setWrongCode(true);
      }
      return;
    }
    done.current = true;
    haptic('success');
    onScanned(r);
  };

  const granted = permission?.granted;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      onShow={() => {
        done.current = false;
        lastWrong.current = '';
        setWrongCode(false);
        if (permission && !permission.granted && permission.canAskAgain) requestPermission();
      }}
    >
      <View style={st.root}>
        {granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onCode} />
        ) : (
          <View style={st.center}>
            <Ionicons name="camera-outline" size={44} color="#fff" />
            <T color="#fff" style={{ textAlign: 'center', marginTop: 12, marginBottom: 20 }}>
              {tr('Odo needs the camera to read the QR code on the receipt. The picture is not saved or sent anywhere.')}
            </T>
            {permission && !permission.canAskAgain ? (
              <Button title={tr('Open Settings')} onPress={() => Linking.openSettings()} />
            ) : (
              <Button title={tr('Allow Camera')} onPress={requestPermission} />
            )}
          </View>
        )}

        {granted ? (
          <View pointerEvents="none" style={st.center}>
            <View style={st.frame} />
            <View style={[st.hint, wrongCode && { backgroundColor: 'rgba(255,149,0,0.9)' }]}>
              <T v="subhead" color="#fff" style={{ textAlign: 'center' }}>
                {wrongCode ? tr('That QR code isn’t from a fiscal receipt. Point at the code printed at the bottom of the receipt.') : tr('Point the camera at the QR code at the bottom of the receipt.')}
              </T>
            </View>
          </View>
        ) : null}

        <Pressable onPress={onClose} hitSlop={12} style={[st.close, { top: insets.top + 12 }]}>
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 32 },
  frame: { width: 240, height: 240, borderRadius: 24, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  hint: { marginTop: 24, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', maxWidth: 320 },
  close: { position: 'absolute', left: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
});

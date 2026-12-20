import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { Row, Section, Sheet, T } from '@/components/ui';
import { autoDriveSupported, requestAutoDrivePermission } from '@/lib/autodrive';
import { notify } from '@/lib/confirm';
import { t as tr } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Opt-in features that are still being tried out. */
export default function Experimental() {
  const t = useTheme();
  return (
    <Sheet title={tr('Experimental Features')}>
      <View style={{ flexDirection: 'row', gap: 8, marginHorizontal: 20, marginBottom: 20 }}>
        <Ionicons name="flask" size={18} color={t.orange} />
        <T v="subhead" color={t.text2} style={{ flex: 1 }}>
          {tr('These features are new and still being tested. They may not always work as expected, and they may change or be removed in a later version. Turn them off at any time.')}
        </T>
      </View>
      {autoDriveSupported ? <AutoDrive /> : null}
      <ReceiptScan />
    </Sheet>
  );
}

function AutoDrive() {
  const t = useTheme();
  const { data, setSettings } = useStore();
  const [asking, setAsking] = useState(false);
  const toggle = async (on: boolean) => {
    if (!on) return setSettings({ autoDrive: false });
    setAsking(true);
    try {
      if (await requestAutoDrivePermission()) setSettings({ autoDrive: true });
      else
        notify(
          tr('Location “Always” needed'),
          tr('To notice drives while Odo is closed, allow location “Always” (Android: “Allow all the time”) for Odo in your phone’s settings, then turn this on again.'),
        );
    } finally {
      setAsking(false);
    }
  };
  return (
    <Section
      header={tr('Journeys')}
      footer={tr('Odo notices when you start driving, records the route and asks you about it the next time you open the app. Pick the car or discard it if you were on a bus or train. GPS only turns on after you move away from where the phone last stood still, and turns off again when you stop. The route stays on this device.')}
    >
      <Row
        icon="car"
        iconColor={t.green}
        title={tr('Detect drives automatically')}
        subtitle={tr('No need to press Start')}
        right={<Switch value={data.settings.autoDrive === true} disabled={asking} onValueChange={toggle} />}
      />
    </Section>
  );
}

function ReceiptScan() {
  const t = useTheme();
  const { data, setSettings } = useStore();
  return (
    <Section
      header={tr('Fuel')}
      footer={tr('Adds a Scan Receipt button to the fuel form. It reads the QR code on a Bulgarian fiscal receipt and fills in the date and total. The camera picture is read on the phone and never saved or sent.')}
    >
      <Row
        icon="qr-code"
        iconColor={t.tint}
        title={tr('Scan fuel receipts')}
        subtitle={tr('Date and total from the QR code')}
        right={<Switch value={data.settings.receiptScan === true} onValueChange={(receiptScan) => setSettings({ receiptScan })} />}
      />
    </Section>
  );
}

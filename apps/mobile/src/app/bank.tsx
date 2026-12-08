import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { Button, Header, Notice, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

type Params = { bankName?: string; accountNumber?: string; accountName?: string; amount?: string; label?: string }

function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="small">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.faint}
        {...props}
        style={[{ height: 54, borderRadius: 18, backgroundColor: c.card, paddingHorizontal: 18, fontFamily: f.semi, fontSize: 17, color: c.ink }, props.style]}
      />
    </View>
  )
}

/** Check the bank details read from a shop's sign (or type them), then pay the shop in naira. */
export default function BankScreen() {
  const p = useLocalSearchParams<Params>()
  const [bankName, setBankName] = useState(p.bankName ?? '')
  const [accountNumber, setAccountNumber] = useState(p.accountNumber ?? '')
  const [accountName, setAccountName] = useState(p.accountName ?? '')
  const [amount, setAmount] = useState(p.amount ?? '')
  const [error, setError] = useState<string | null>(null)
  const scanned = !!p.accountNumber

  function next() {
    const digits = accountNumber.replace(/\D/g, '')
    const n = Number(amount.replace(/[^\d.]/g, ''))
    if (bankName.trim().length < 2) return setError('Add the bank, as written on the sign.')
    if (digits.length !== 10) return setError('Account numbers have 10 digits.')
    if (!(n > 0)) return setError('Add the amount in naira.')
    setError(null)
    router.push({
      pathname: '/pay',
      params: { kind: 'bank', bankName: bankName.trim(), accountNumber: digits, accountName: accountName.trim(), amount: String(n), currency: 'NGN', label: accountName.trim() || p.label || bankName.trim() },
    })
  }

  return (
    <Screen scroll>
      <Header title="Pay by" accent="transfer" subtitle={scanned ? "Read from the shop's sign. Check it matches." : "Type the shop's bank details."} />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 20, backgroundColor: c.warnBg }}>
        <Ionicons name="business-outline" size={20} color={c.ink} />
        <T v="small" style={{ flex: 1, color: c.ink }}>
          The shop gets a normal bank transfer in naira. It doesn't need crypto or an app.
        </T>
      </View>
      <Field label="Bank" value={bankName} onChangeText={setBankName} placeholder="e.g. Moniepoint, OPay, GTBank" autoCapitalize="words" />
      <Field label="Account number" value={accountNumber} onChangeText={(v) => setAccountNumber(v.replace(/[^\d ]/g, ''))} placeholder="10 digits" keyboardType="number-pad" maxLength={13} style={{ fontFamily: f.mono, letterSpacing: 1 }} />
      <Field label="Account name" value={accountName} onChangeText={setAccountName} placeholder="As shown on the sign" autoCapitalize="characters" />
      <Field label="Amount (₦)" value={amount} onChangeText={setAmount} placeholder="500" keyboardType="decimal-pad" style={{ fontSize: 22 }} />
      {error ? <Notice text={error} tone="error" /> : null}
      <Button title="Continue" icon="arrow-forward" onPress={next} style={{ marginTop: 'auto' }} />
    </Screen>
  )
}

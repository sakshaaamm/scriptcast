// Sign in and sign up with Clerk's custom-flow API. Sign-up verifies the email with a
// 6-digit code; a new device signing in with a password confirms with an emailed code too.
import { useSignIn, useSignUp } from '@clerk/expo';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Field, Notice, Segmented } from '@/components/ui';
import { messageFor } from '@/lib/errors';
import { cardShadow, colors, radius } from '@/lib/theme';

type Mode = 'signIn' | 'signUp';
type Step = 'details' | 'phone' | 'code';
type CodeFor = 'signUpEmail' | 'signUpPhone' | 'signInTrust' | 'signInEmail';

export default function SignInScreen() {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();

  const [mode, setMode] = useState<Mode>('signIn');
  const [step, setStep] = useState<Step>('details');
  const [codeFor, setCodeFor] = useState<CodeFor>('signUpEmail');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const emailAddress = email.trim();
  // The keyboard's Next key on the email field moves on to the password
  const passwordRef = useRef<TextInputInstance>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await action();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  // Clerk's methods return { error } instead of throwing
  const check = (result: { error: unknown }) => {
    if (result.error) throw result.error;
  };

  const goHome = () => router.replace('/');
  const finishSignIn = async () => check(await signIn.finalize({ navigate: goHome }));
  const finishSignUp = async () => check(await signUp.finalize({ navigate: goHome }));

  const showCodeStep = (target: CodeFor, message?: string) => {
    setCodeFor(target);
    setCode('');
    setStep('code');
    if (message) setInfo(message);
  };

  const afterSignUpVerified = async () => {
    if (signUp.status === 'complete') return finishSignUp();
    // Some Clerk setups also require a phone number at sign-up
    if (signUp.missingFields.includes('phone_number')) {
      setStep('phone');
      setInfo('Email confirmed. This app also needs a phone number.');
      return;
    }
    const missing = signUp.missingFields.join(', ') || 'more details';
    throw new Error(`Sign-up still needs: ${missing}.`);
  };

  const submitDetails = () =>
    run(async () => {
      if (!emailAddress) throw new Error('Enter your email address.');

      if (mode === 'signIn') {
        if (!password) throw new Error('Enter your password.');
        check(await signIn.password({ emailAddress, password }));
        if (signIn.status === 'complete') return finishSignIn();
        if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
          if (!signIn.supportedSecondFactors.some((factor) => factor.strategy === 'email_code')) {
            throw new Error('This account needs a verification step this app does not support. Try "Email me a code".');
          }
          check(await signIn.mfa.sendEmailCode());
          return showCodeStep('signInTrust', `New device: we emailed a code to ${emailAddress} to confirm it's you.`);
        }
        throw new Error('This sign-in needs another step. Try "Email me a code" instead.');
      }

      if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
      check(
        await signUp.password({
          emailAddress,
          password,
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
        }),
      );
      check(await signUp.verifications.sendEmailCode());
      showCodeStep('signUpEmail');
    });

  const emailMeACode = () =>
    run(async () => {
      if (!emailAddress) throw new Error('Enter your email address first.');
      check(await signIn.emailCode.sendCode({ emailAddress }));
      showCodeStep('signInEmail');
    });

  const submitPhone = () =>
    run(async () => {
      const phoneNumber = phone.replace(/[\s()-]/g, '');
      if (!/^\+\d{8,15}$/.test(phoneNumber)) throw new Error('Enter your number with its country code, like +91 98765 43210.');
      check(await signUp.update({ phoneNumber }));
      check(await signUp.verifications.sendPhoneCode());
      showCodeStep('signUpPhone');
    });

  // Takes the code as an argument: typing the sixth digit verifies before `code` state updates
  const verifyCode = (entered = code) =>
    run(async () => {
      const value = entered.trim();
      if (value.length < 6) throw new Error('Enter the 6-digit code.');

      if (codeFor === 'signUpEmail') {
        check(await signUp.verifications.verifyEmailCode({ code: value }));
        return afterSignUpVerified();
      }
      if (codeFor === 'signUpPhone') {
        check(await signUp.verifications.verifyPhoneCode({ code: value }));
        return afterSignUpVerified();
      }
      if (codeFor === 'signInTrust') check(await signIn.mfa.verifyEmailCode({ code: value }));
      else check(await signIn.emailCode.verifyCode({ code: value }));

      if (signIn.status !== 'complete') throw new Error("That code didn't finish signing you in. Try again.");
      return finishSignIn();
    });

  const resendCode = () =>
    run(async () => {
      if (codeFor === 'signUpEmail') check(await signUp.verifications.sendEmailCode());
      else if (codeFor === 'signUpPhone') check(await signUp.verifications.sendPhoneCode());
      else if (codeFor === 'signInTrust') check(await signIn.mfa.sendEmailCode());
      else check(await signIn.emailCode.sendCode({ emailAddress }));
      setInfo('We sent a new code.');
    });

  const startOver = () => {
    setStep('details');
    setCode('');
    setError(null);
    setInfo(null);
    void signIn.reset();
    void signUp.reset();
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const codeDestination = codeFor === 'signUpPhone' ? phone.trim() : emailAddress;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Image source={require('@/assets/images/logo.png')} style={styles.logo} accessibilityLabel="ScriptCast logo" />
            <AppText variant="display">ScriptCast</AppText>
            <AppText variant="body" style={styles.center}>
              Describe an idea. An AI agent researches and writes the script, then it comes back as a voice-over in a
              library voice or your own.
            </AppText>
          </View>

          <View style={styles.card}>
            {step === 'details' ? (
              <>
                <Segmented
                  options={[
                    { value: 'signIn', label: 'Sign in' },
                    { value: 'signUp', label: 'Create account' },
                  ]}
                  value={mode}
                  onChange={switchMode}
                />
                {mode === 'signUp' ? (
                  <View style={styles.nameRow}>
                    <Field
                      label="First name"
                      testID="first-name-input"
                      value={firstName}
                      onChangeText={setFirstName}
                      autoComplete="given-name"
                      textContentType="givenName"
                      style={styles.flex}
                    />
                    <Field
                      label="Last name"
                      testID="last-name-input"
                      value={lastName}
                      onChangeText={setLastName}
                      autoComplete="family-name"
                      textContentType="familyName"
                      style={styles.flex}
                    />
                  </View>
                ) : null}
                <Field
                  label="Email"
                  testID="email-input"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="you@example.com"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
                <Field
                  ref={passwordRef}
                  label="Password"
                  testID="password-input"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                  textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
                  hint={mode === 'signUp' ? 'At least 8 characters.' : undefined}
                  onSubmitEditing={submitDetails}
                  returnKeyType="go"
                />
                <Button
                  title={mode === 'signIn' ? 'Sign in' : 'Create account'}
                  onPress={submitDetails}
                  loading={busy}
                  size="lg"
                />
                {mode === 'signIn' ? (
                  <Pressable accessibilityRole="button" onPress={emailMeACode} disabled={busy} style={styles.linkButton}>
                    <Text style={styles.link}>Forgot your password? Email me a code</Text>
                  </Pressable>
                ) : null}
              </>
            ) : step === 'phone' ? (
              <>
                <AppText variant="heading">Add your phone number</AppText>
                <Field
                  label="Phone number"
                  testID="phone-input"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  placeholder="+91 98765 43210"
                />
                <Button title="Send code" onPress={submitPhone} loading={busy} size="lg" />
                <Pressable accessibilityRole="button" onPress={startOver} style={styles.linkButton}>
                  <Text style={styles.link}>Start over</Text>
                </Pressable>
              </>
            ) : (
              <>
                <AppText variant="heading">Check your {codeFor === 'signUpPhone' ? 'messages' : 'email'}</AppText>
                <AppText variant="body">Enter the 6-digit code we sent to {codeDestination}.</AppText>
                <Field
                  label="Code"
                  testID="code-input"
                  value={code}
                  onChangeText={(text) => {
                    // Phone number pads have no return key, so a full code submits itself
                    const digits = text.replace(/\D/g, '').slice(0, 6);
                    setCode(digits);
                    if (digits.length === 6 && !busy) void verifyCode(digits);
                  }}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  inputStyle={styles.codeInput}
                  onSubmitEditing={() => void verifyCode()}
                  autoFocus
                />
                <Button title="Verify" onPress={() => void verifyCode()} loading={busy} size="lg" />
                <View style={styles.codeLinks}>
                  <Pressable accessibilityRole="button" onPress={resendCode} disabled={busy} style={styles.linkButton}>
                    <Text style={styles.link}>Send a new code</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={startOver} style={styles.linkButton}>
                    <Text style={styles.link}>Start over</Text>
                  </Pressable>
                </View>
              </>
            )}

            {error ? <Notice tone="error" message={error} /> : null}
            {info && !error ? <Notice tone="info" message={info} /> : null}
            {/* Clerk renders its bot check here on the web when sign-up protection is on */}
            <View nativeID="clerk-captcha" />
          </View>

          <AppText variant="caption" style={styles.center}>
            Built with Expo, Clerk, Supabase and OpenRouter.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 20 },
  brand: { alignItems: 'center', gap: 10, maxWidth: 440, width: '100%', alignSelf: 'center' },
  logo: { width: 72, height: 72, borderRadius: 18 },
  center: { textAlign: 'center' },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: 14,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    boxShadow: cardShadow,
  },
  nameRow: { flexDirection: 'row', gap: 10 },
  linkButton: { alignSelf: 'center', paddingVertical: 4 },
  link: { fontSize: 14, fontWeight: '600', color: colors.primary },
  codeLinks: { flexDirection: 'row', justifyContent: 'space-between' },
  codeInput: { fontSize: 22, letterSpacing: 8, textAlign: 'center' },
});
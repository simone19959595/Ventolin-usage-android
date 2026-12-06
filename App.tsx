import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  NativeModules,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const COUNT_KEY = '@ventolin_usage_count';
const MAX_KEY = '@ventolin_max_puffs';
const LANG_KEY = '@ventolin_language';
const DEFAULT_MAX = 200;
const MAX_ALLOWED = 9999;

type LangCode = 'en' | 'it' | 'ar' | 'es' | 'fr' | 'zh' | 'ru';

type Strings = {
  title: string;
  reset: string;
  used: string; // {max}
  remaining: string; // {n}
  setMax: string;
  maxTitle: string;
  maxHint: string;
  save: string;
  cancel: string;
  invalid: string;
  language: string;
};

const LANGUAGES: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'it', label: 'Italiano' },
  { code: 'ar', label: 'العربية' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'zh', label: '中文' },
  { code: 'ru', label: 'Русский' },
];

const T: Record<LangCode, Strings> = {
  en: {
    title: 'Ventolin Usage',
    reset: 'Reset',
    used: 'puffs used (of {max})',
    remaining: '{n} remaining',
    setMax: 'Set max puffs',
    maxTitle: 'Maximum puffs',
    maxHint: 'Enter the total number of puffs in your inhaler.',
    save: 'Save',
    cancel: 'Cancel',
    invalid: 'Enter a whole number from 1 to 9999.',
    language: 'Language',
  },
  it: {
    title: 'Uso Ventolin',
    reset: 'Azzera',
    used: 'puff usati (su {max})',
    remaining: '{n} rimanenti',
    setMax: 'Imposta puff massimi',
    maxTitle: 'Puff massimi',
    maxHint: 'Inserisci il numero totale di puff del tuo inalatore.',
    save: 'Salva',
    cancel: 'Annulla',
    invalid: 'Inserisci un numero intero da 1 a 9999.',
    language: 'Lingua',
  },
  ar: {
    title: 'استخدام فنتولين',
    reset: 'إعادة تعيين',
    used: 'بخّات مستخدمة (من {max})',
    remaining: 'المتبقي {n}',
    setMax: 'تحديد الحد الأقصى',
    maxTitle: 'الحد الأقصى للبخّات',
    maxHint: 'أدخل العدد الإجمالي للبخّات في جهاز الاستنشاق.',
    save: 'حفظ',
    cancel: 'إلغاء',
    invalid: 'أدخل عددًا صحيحًا من 1 إلى 9999.',
    language: 'اللغة',
  },
  es: {
    title: 'Uso de Ventolin',
    reset: 'Reiniciar',
    used: 'inhalaciones usadas (de {max})',
    remaining: '{n} restantes',
    setMax: 'Definir máximo',
    maxTitle: 'Máximo de inhalaciones',
    maxHint: 'Introduce el número total de inhalaciones de tu inhalador.',
    save: 'Guardar',
    cancel: 'Cancelar',
    invalid: 'Introduce un número entero del 1 al 9999.',
    language: 'Idioma',
  },
  fr: {
    title: 'Utilisation de Ventolin',
    reset: 'Réinitialiser',
    used: 'bouffées utilisées (sur {max})',
    remaining: '{n} restantes',
    setMax: 'Définir le maximum',
    maxTitle: 'Maximum de bouffées',
    maxHint: 'Saisissez le nombre total de bouffées de votre inhalateur.',
    save: 'Enregistrer',
    cancel: 'Annuler',
    invalid: 'Saisissez un nombre entier de 1 à 9999.',
    language: 'Langue',
  },
  zh: {
    title: 'Ventolin 使用记录',
    reset: '重置',
    used: '已使用喷数（共 {max}）',
    remaining: '剩余 {n}',
    setMax: '设置最大喷数',
    maxTitle: '最大喷数',
    maxHint: '请输入吸入器的总喷数。',
    save: '保存',
    cancel: '取消',
    invalid: '请输入 1 到 9999 之间的整数。',
    language: '语言',
  },
  ru: {
    title: 'Использование Ventolin',
    reset: 'Сбросить',
    used: 'доз использовано (из {max})',
    remaining: 'осталось {n}',
    setMax: 'Задать максимум',
    maxTitle: 'Максимум доз',
    maxHint: 'Введите общее число доз в вашем ингаляторе.',
    save: 'Сохранить',
    cancel: 'Отмена',
    invalid: 'Введите целое число от 1 до 9999.',
    language: 'Язык',
  },
};

const isLangCode = (v: unknown): v is LangCode =>
  typeof v === 'string' && v in T;

const detectDeviceLanguage = (): LangCode => {
  try {
    let raw = '';
    if (Platform.OS === 'android') {
      // Android exposes the locale as e.g. "en_US" / "it_IT"
      raw = NativeModules.I18nManager?.localeIdentifier || '';
    } else {
      const settings = NativeModules.SettingsManager?.settings;
      raw = settings?.AppleLanguages?.[0] || settings?.AppleLocale || '';
    }
    const code = raw.slice(0, 2).toLowerCase();
    if (isLangCode(code)) return code;
  } catch {
    // ignore and fall back to English
  }
  return 'en';
};

const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [count, setCount] = useState<number>(0);
  const [maxPuffs, setMaxPuffs] = useState<number>(DEFAULT_MAX);
  const [lang, setLang] = useState<LangCode>('en');

  const [maxModalOpen, setMaxModalOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [maxInput, setMaxInput] = useState('');
  const [maxError, setMaxError] = useState(false);

  const t = T[lang];
  const isRTL = lang === 'ar';
  const rowDir = isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';

  useEffect(() => {
    const load = async () => {
      try {
        const [savedCount, savedMax, savedLang] = await Promise.all([
          AsyncStorage.getItem(COUNT_KEY),
          AsyncStorage.getItem(MAX_KEY),
          AsyncStorage.getItem(LANG_KEY),
        ]);
        if (savedCount !== null) {
          const n = parseInt(savedCount, 10);
          setCount(Number.isNaN(n) ? 0 : Math.max(0, n));
        }
        if (savedMax !== null) {
          const m = parseInt(savedMax, 10);
          if (!Number.isNaN(m) && m >= 1 && m <= MAX_ALLOWED) setMaxPuffs(m);
        }
        setLang(isLangCode(savedLang) ? savedLang : detectDeviceLanguage());
      } catch (e) {
        console.error('Failed to load saved data', e);
        setLang(detectDeviceLanguage());
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  const save = async (key: string, value: string) => {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (e) {
      console.error('Failed to save', key, e);
    }
  };

  const updateCount = (newCount: number) => {
    const safe = Math.max(0, newCount);
    setCount(safe);
    save(COUNT_KEY, safe.toString());
  };

  const chooseLanguage = (code: LangCode) => {
    setLang(code);
    save(LANG_KEY, code);
    setLangModalOpen(false);
  };

  const openMaxModal = () => {
    setMaxInput(String(maxPuffs));
    setMaxError(false);
    setMaxModalOpen(true);
  };

  const submitMax = () => {
    const trimmed = maxInput.trim();
    const n = /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : NaN;
    if (Number.isNaN(n) || n < 1 || n > MAX_ALLOWED) {
      setMaxError(true);
      return;
    }
    setMaxPuffs(n);
    save(MAX_KEY, n.toString());
    setMaxModalOpen(false);
  };

  if (!loaded) {
    return <View style={styles.container} />;
  }

  const remaining = Math.max(0, maxPuffs - count);
  const isLow = count >= Math.ceil(maxPuffs * 0.9);
  const currentLangLabel =
    LANGUAGES.find((l) => l.code === lang)?.label ?? 'English';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />

      <View style={[styles.topBar, { flexDirection: rowDir }]}>
        <Text
          style={[styles.title, { textAlign, flexShrink: 1 }]}
          numberOfLines={2}
        >
          {t.title}
        </Text>
        <TouchableOpacity
          testID="reset-button"
          accessibilityLabel={t.reset}
          style={styles.resetButton}
          onPress={() => updateCount(0)}
        >
          <Text style={styles.resetText}>{t.reset}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.counterContainer}>
        <Text
          testID="puff-counter"
          style={[styles.countText, isLow && styles.lowCountText]}
        >
          {count}
        </Text>
        <Text style={styles.subtitle}>{fill(t.used, { max: maxPuffs })}</Text>

        <View style={[styles.badge, isLow && styles.lowBadge]}>
          <Text style={[styles.badgeText, isLow && styles.lowBadgeText]}>
            {fill(t.remaining, { n: remaining })}
          </Text>
        </View>

        <View style={[styles.settingsRow, { flexDirection: rowDir }]}>
          <TouchableOpacity
            testID="set-max-button"
            accessibilityLabel={t.setMax}
            style={styles.chip}
            onPress={openMaxModal}
          >
            <Text style={styles.chipText}>✎ {t.setMax}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="language-button"
            accessibilityLabel={t.language}
            style={styles.chip}
            onPress={() => setLangModalOpen(true)}
          >
            <Text style={styles.chipText}>🌐 {currentLangLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.controlsRow}>
        <TouchableOpacity
          testID="minus-button"
          accessibilityLabel="Minus"
          style={[styles.circleButton, styles.minusButton]}
          onPress={() => updateCount(count - 1)}
        >
          <Text style={styles.minusText}>−</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="plus-button"
          accessibilityLabel="Plus"
          style={[styles.circleButton, styles.plusButton]}
          onPress={() => updateCount(count + 1)}
        >
          <Text style={styles.plusText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Max puffs modal */}
      <Modal
        visible={maxModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMaxModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setMaxModalOpen(false)}
          />
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { textAlign }]}>{t.maxTitle}</Text>
            <Text style={[styles.cardHint, { textAlign }]}>{t.maxHint}</Text>
            <TextInput
              testID="max-input"
              style={[
                styles.input,
                { textAlign },
                maxError && styles.inputError,
              ]}
              value={maxInput}
              onChangeText={(v) => {
                setMaxInput(v.replace(/[^0-9]/g, ''));
                setMaxError(false);
              }}
              keyboardType="number-pad"
              maxLength={4}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={submitMax}
            />
            {maxError && (
              <Text style={[styles.errorText, { textAlign }]}>{t.invalid}</Text>
            )}
            <View style={[styles.cardButtons, { flexDirection: rowDir }]}>
              <TouchableOpacity
                style={[styles.cardButton, styles.cancelButton]}
                onPress={() => setMaxModalOpen(false)}
              >
                <Text style={styles.cancelText}>{t.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="save-max-button"
                style={[styles.cardButton, styles.saveButton]}
                onPress={submitMax}
              >
                <Text style={styles.saveText}>{t.save}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Language modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLangModalOpen(false)}
          />
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { textAlign }]}>{t.language}</Text>
            {LANGUAGES.map((l) => {
              const selected = l.code === lang;
              return (
                <TouchableOpacity
                  key={l.code}
                  testID={`lang-${l.code}`}
                  style={[
                    styles.langRow,
                    { flexDirection: rowDir },
                    selected && styles.langRowSelected,
                  ]}
                  onPress={() => chooseLanguage(l.code)}
                >
                  <Text
                    style={[styles.langLabel, selected && styles.langLabelSelected]}
                  >
                    {l.label}
                  </Text>
                  {selected && <Text style={styles.check}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  topBar: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111827',
  },
  counterContainer: {
    alignItems: 'center',
  },
  countText: {
    fontSize: 88,
    fontWeight: '800',
    color: '#0284C7',
  },
  lowCountText: {
    color: '#DC2626',
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  badge: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
  },
  lowBadge: {
    backgroundColor: '#FEE2E2',
  },
  badgeText: {
    color: '#0284C7',
    fontWeight: '600',
    fontSize: 14,
  },
  lowBadgeText: {
    color: '#DC2626',
  },
  settingsRow: {
    marginTop: 24,
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 28,
    marginBottom: 24,
  },
  circleButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minusButton: {
    backgroundColor: '#E5E7EB',
  },
  plusButton: {
    backgroundColor: '#0284C7',
  },
  minusText: {
    fontSize: 38,
    fontWeight: '600',
    color: '#111827',
  },
  plusText: {
    fontSize: 38,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  resetButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
  },
  resetText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
  },
  cardHint: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 14,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    backgroundColor: '#F9FAFB',
  },
  inputError: {
    borderColor: '#DC2626',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    marginTop: 8,
  },
  cardButtons: {
    marginTop: 18,
    gap: 10,
  },
  cardButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#E5E7EB',
  },
  saveButton: {
    backgroundColor: '#0284C7',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  langRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  langRowSelected: {
    backgroundColor: '#E0F2FE',
  },
  langLabel: {
    fontSize: 17,
    color: '#111827',
  },
  langLabelSelected: {
    fontWeight: '700',
    color: '#0284C7',
  },
  check: {
    fontSize: 18,
    color: '#0284C7',
    fontWeight: '700',
  },
});

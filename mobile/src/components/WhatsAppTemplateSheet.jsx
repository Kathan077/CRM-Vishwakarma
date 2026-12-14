import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { Check, ChevronDown, MessageCircle, Send, X } from 'lucide-react-native';
import { masterOptionApi } from '../api/masterOptionApi';
import { useCompany } from '../context/CompanyContext';
import { COLORS, RADII, SPACING } from '../config/theme';
import { openWhatsAppChat } from '../utils/phoneLinks';
import {
  buildTemplateVariableMap,
  getFallbackWhatsAppTemplates,
  pickDefaultWhatsAppTemplate,
  renderWhatsAppTemplate,
  sortWhatsAppTemplates
} from '../utils/whatsappTemplates';

export default function WhatsAppTemplateSheet({
  visible,
  category,
  record,
  phoneNumber = '',
  title = 'WhatsApp Message',
  onClose
}) {
  const { activeCompany } = useCompany();
  const [templates, setTemplates] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const companyId = record?.companyId?._id || record?.companyId || activeCompany?._id || null;

  useEffect(() => {
    if (!visible || !record) return;
    let cancelled = false;
    setDropdownOpen(false);

    const vars = buildTemplateVariableMap(category, record, activeCompany);
    const fallbackList = getFallbackWhatsAppTemplates(category);
    const fallbackDef = pickDefaultWhatsAppTemplate(fallbackList);
    setTemplates(fallbackList);
    setSelectedId(fallbackDef?._id || '');
    setMessage(fallbackDef ? renderWhatsAppTemplate(fallbackDef.body, vars) : '');
    setLoading(true);

    masterOptionApi
      .listOptions(category, companyId)
      .then((res) => {
        if (cancelled) return;
        const rawList =
          res?.grouped?.[category] ||
          (Array.isArray(res?.items) ? res.items.filter((i) => i.category === category) : []);
        const parsed = sortWhatsAppTemplates(rawList);
        if (parsed.length > 0) {
          setTemplates(parsed);
          const def = pickDefaultWhatsAppTemplate(parsed);
          setSelectedId(def?._id || '');
          setMessage(def ? renderWhatsAppTemplate(def.body, vars) : '');
        }
      })
      .catch(() => {
        // Keep built-in fallback templates when server has not seeded/restarted yet
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, category, record, companyId, activeCompany]);

  const selectedTemplate = templates.find((t) => String(t._id) === String(selectedId)) || null;

  const handleSelectTemplate = (tpl) => {
    setSelectedId(tpl._id);
    setDropdownOpen(false);
    const vars = buildTemplateVariableMap(category, record, activeCompany);
    setMessage(renderWhatsAppTemplate(tpl.body, vars));
  };

  const handleSend = async () => {
    await openWhatsAppChat(phoneNumber, message.trim());
    onClose?.();
  };

  return (
    <Modal
      visible={Boolean(visible)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <MessageCircle size={18} color={COLORS.success} />
              </View>
              <View style={styles.titleWrap}>
                <Text style={styles.title} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {phoneNumber || 'WhatsApp Chat'}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Select Message Format</Text>
          <Pressable
            onPress={() => templates.length > 0 && setDropdownOpen((prev) => !prev)}
            style={styles.dropdownTrigger}
          >
            <Text style={styles.dropdownText} numberOfLines={1}>
              {selectedTemplate
                ? `${selectedTemplate.label}${selectedTemplate.isDefault ? ' (Default)' : ''}`
                : 'Select Format'}
            </Text>
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.brandAccent} />
            ) : (
              <ChevronDown size={16} color={COLORS.textMuted} />
            )}
          </Pressable>

          {dropdownOpen && templates.length > 0 && (
            <ScrollView style={styles.dropdownMenu} nestedScrollEnabled>
              {templates.map((tpl) => {
                const isSelected = String(tpl._id) === String(selectedId);
                return (
                  <Pressable
                    key={tpl._id}
                    onPress={() => handleSelectTemplate(tpl)}
                    style={[styles.dropdownOption, isSelected && styles.dropdownOptionActive]}
                  >
                    <View style={styles.optionTextWrap}>
                      <Text
                        style={[styles.optionLabel, isSelected && styles.optionLabelActive]}
                        numberOfLines={1}
                      >
                        {tpl.label}
                      </Text>
                      {tpl.isDefault && <Text style={styles.defaultBadge}>Pre-Format Default</Text>}
                    </View>
                    {isSelected && <Check size={16} color={COLORS.brandAccent} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <Text style={styles.fieldLabel}>Message Preview (Editable)</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
            placeholder="Type your WhatsApp message..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.messageInput}
          />

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSend} style={styles.sendBtn}>
              <Send size={15} color="#ffffff" />
              <Text style={styles.sendText}>Send on WhatsApp</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end'
  },
  dismissArea: {
    flex: 1
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : SPACING.lg,
    gap: 10
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 4
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 2
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    alignItems: 'center',
    justifyContent: 'center'
  },
  titleWrap: {
    flex: 1,
    minWidth: 0
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgMuted,
    alignItems: 'center',
    justifyContent: 'center'
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 2
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgMuted
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  dropdownPlaceholder: {
    fontSize: 13,
    color: COLORS.textMuted
  },
  dropdownText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  dropdownMenu: {
    maxHeight: 155,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#ffffff'
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  dropdownOptionActive: {
    backgroundColor: COLORS.brandAccentSoft
  },
  optionTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  optionLabelActive: {
    color: COLORS.brandAccent,
    fontWeight: '700'
  },
  defaultBadge: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.success
  },
  messageInput: {
    minHeight: 135,
    maxHeight: 200,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgMuted,
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textPrimary
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#ffffff'
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  sendBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.success
  },
  sendText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff'
  }
});


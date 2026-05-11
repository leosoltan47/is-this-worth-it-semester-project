import { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CircleButton, PrimaryButton, ScreenTitle } from '../components/ui';
import type { ChatMessage } from '../types';
import { t, type Locale } from '../i18n';
import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

type ExplanationChatScreenProps = {
  locale: Locale;
  draft: string;
  isSending: boolean;
  messages: ChatMessage[];
  onBack: () => void;
  onChangeDraft: (value: string) => void;
  onSend: (value: string) => void;
};

export function ExplanationChatScreen({
  locale,
  draft,
  isSending,
  messages,
  onBack,
  onChangeDraft,
  onSend,
}: ExplanationChatScreenProps) {
  const scrollRef = useRef<ScrollView | null>(null);

  function scrollToBottom(animated: boolean) {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  }

  const chatPrompts = [
    t('chat.promptOne', locale),
    t('chat.promptTwo', locale),
    t('chat.promptThree', locale),
  ];

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.safeArea}
      >
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <CircleButton label="←" onPress={onBack} />
            <ScreenTitle
              title={t('chat.title', locale)}
              subtitle={t('chat.body', locale)}
            />
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            onContentSizeChange={() => scrollToBottom(messages.length > 0)}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.promptRow}>
              {chatPrompts.map((prompt) => (
                <Pressable
                  key={prompt}
                  disabled={isSending}
                  onPress={() => onSend(prompt)}
                  style={[styles.promptPill, isSending && styles.promptPillDisabled]}
                >
                  <Text style={styles.promptPillText}>{prompt}</Text>
                </Pressable>
              ))}
            </View>

            {messages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageBubble,
                  message.role === 'assistant' ? styles.assistantBubble : styles.userBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageRole,
                    message.role === 'assistant' ? styles.assistantRole : styles.userRole,
                  ]}
                >
                  {message.role === 'assistant' ? t('chat.assistant', locale) : t('chat.user', locale)}
                </Text>
                <Text
                  style={[
                    styles.messageText,
                    message.role === 'assistant' ? styles.assistantText : styles.userText,
                  ]}
                >
                  {message.text}
                </Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={onChangeDraft}
              editable={!isSending}
              multiline
              placeholder={t('chat.placeholder', locale)}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <PrimaryButton label={t('common.send', locale)} onPress={isSending ? undefined : () => onSend(draft)} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  container: {
    flex: 1,
    gap: spacing.lg,
    padding: spacing.lg,
  },
  headerRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  promptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  promptPill: {
    backgroundColor: colors.panel, // brutalist
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // brutalist
    borderColor: colors.text, // brutalist
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadows.card, // brutalist
  },
  promptPillDisabled: {
    opacity: 0.55,
  },
  promptPillText: {
    fontFamily: typography.mono, // brutalist
    color: colors.text,
    fontSize: 12,
    fontWeight: 'bold', // brutalist
    textTransform: 'uppercase', // brutalist
  },
  messageBubble: {
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // brutalist
    borderColor: colors.text, // brutalist
    padding: spacing.lg,
    ...shadows.card, // brutalist
  },
  assistantBubble: {
    backgroundColor: colors.panel,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primarySoft,
    maxWidth: '92%',
  },
  messageRole: {
    fontFamily: typography.mono, // brutalist
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  assistantRole: {
    color: colors.primary,
  },
  userRole: {
    color: colors.text, // brutalist
  },
  messageText: {
    fontFamily: typography.sans, // brutalist
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500', // brutalist
  },
  assistantText: {
    color: colors.text,
  },
  userText: {
    color: colors.text,
  },
  composer: {
    backgroundColor: colors.panel,
    borderColor: colors.text, // brutalist
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // brutalist
    gap: spacing.md,
    padding: spacing.lg,
    ...shadows.card, // brutalist
  },
  input: {
    fontFamily: typography.sans, // brutalist
    backgroundColor: colors.panelSoft,
    borderColor: colors.text, // brutalist
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // brutalist
    color: colors.text,
    minHeight: 96,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: 'top',
    ...shadows.card, // brutalist
  },
});

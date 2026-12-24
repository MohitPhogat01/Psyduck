import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { router } from "expo-router";
import { Workflow } from "../components/workflows";
import { Button, Field, Heading, Txt, s } from "../components/ui";
import { InlineOptions } from "../components/filters";
import { PsyduckMascot } from "../components/psyduck-mascot";
import { colors as c } from "../theme";
import {
  readCredentials,
  saveCredentials,
  removeCredentials,
  type AICredentials,
} from "../lib/ai/credentials";
import { sharedConnection } from "../lib/ai/shared";
export default function AISettings() {
  const shared = sharedConnection();
  const [personal, setPersonal] = useState(!shared);
  const [provider, setProvider] = useState<AICredentials["provider"]>("groq");
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState<AICredentials | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    readCredentials()
      .then((value) => {
        if (active) {
          setSaved(value);
          if (value) {
            setProvider(value.provider);
            setPersonal(true);
          }
        }
      })
      .catch(() => {
        if (active)
          setError("Couldn’t read your key. Try reopening this screen.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const keepKey = saved?.provider === provider ? saved.key : "";
  return (
    <Workflow
      title="AI connection"
      back={() =>
        router.canGoBack() ? router.back() : router.replace("/settings")
      }
    >
      <View style={[s.row, { gap: 16 }]}>
        <PsyduckMascot size={52} />
        <View style={{ flex: 1, gap: 4 }}>
          <Heading size={24}>A little help from Psyduck</Heading>
          <Txt style={{ color: c.muted, fontSize: 13 }}>
            Turn a quick message into an entry.
          </Txt>
        </View>
      </View>
      {!!shared && (
        <View style={[s.card, { gap: 12 }]}>
          <Heading size={20}>
            {saved ? "Your own connection is active" : "Shared chat is ready"}
          </Heading>
          <Txt style={{ fontSize: 13, color: c.muted }}>
            {saved
              ? "Remove your saved key to switch back to shared access."
              : "No API key needed. Groq responds first, with Gemini as a backup."}
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted }}>
            Chat messages pass through Psyduck’s server to the provider. Saved
            entries and your cycle journal stay on your device. Google’s free
            tier may use messages to improve its products.
          </Txt>
          {!personal && (
            <Button
              label="Use my own API key"
              small
              variant="ghost"
              onPress={() => setPersonal(true)}
            />
          )}
        </View>
      )}
      {personal && (
        <View style={[s.card, { gap: 16 }]}>
          <InlineOptions
            label="AI provider"
            value={provider}
            onChange={(value) => {
              setProvider(value);
              setKey("");
              setError("");
              setMessage("");
            }}
            options={[
              { value: "groq", label: "Groq" },
              { value: "gemini", label: "Gemini" },
            ]}
          />
          <Field
            label="API key"
            value={key}
            onChangeText={setKey}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={500}
            placeholder={
              keepKey
                ? "Key saved · enter a new key to replace it"
                : "Paste your API key"
            }
          />
          <Txt style={{ fontSize: 12, color: c.muted }}>
            {Platform.OS === "web"
              ? "For this preview, your key stays in memory until you reload."
              : "Your key is stored securely on this phone, outside app backups."}
          </Txt>
          <Button
            label={busy ? "Saving…" : "Save connection"}
            disabled={busy || !(key.trim() || keepKey)}
            onPress={() => {
              const nextKey = key.trim() || keepKey;
              if (nextKey.length < 10) {
                setError("Paste a complete API key.");
                return;
              }
              setBusy(true);
              setError("");
              setMessage("");
              void saveCredentials({ provider, key: nextKey })
                .then(() => {
                  setSaved({ provider, key: nextKey });
                  setKey("");
                  setMessage(
                    "Connection saved. Send a message in chat to try it.",
                  );
                })
                .catch(() => setError("Couldn’t save your key. Try again."))
                .finally(() => setBusy(false));
            }}
          />
          {!!saved && (
            <Button
              label="Remove saved key"
              variant="danger"
              small
              disabled={busy}
              onPress={() => {
                setBusy(true);
                void removeCredentials()
                  .then(() => {
                    setSaved(null);
                    setKey("");
                    setMessage(
                      shared ? "Shared chat is now active." : "Key removed.",
                    );
                    if (shared) setPersonal(false);
                  })
                  .catch(() => setError("Couldn’t remove the key. Try again."))
                  .finally(() => setBusy(false));
              }}
            />
          )}
        </View>
      )}
      {!!error && (
        <Txt accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Txt>
      )}
      {!!message && (
        <Txt accessibilityLiveRegion="polite" style={{ color: c.green }}>
          {message}
        </Txt>
      )}
      {personal && (
        <View style={{ gap: 10 }}>
          <Txt style={{ fontSize: 13 }}>
            Only messages you send in chat go to{" "}
            {provider === "groq" ? "Groq" : "Google"}. Your saved entries and
            cycle journal are not included.
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted }}>
            {provider === "gemini"
              ? "Google’s free tier may use submitted content to improve its products. "
              : "Your provider’s data policy applies. "}
            Free access has usage limits; any charges follow your provider
            account’s plan.
          </Txt>
          <View style={s.wrap}>
            <Button
              label="Get an API key"
              variant="secondary"
              small
              onPress={() => {
                void Linking.openURL(
                  provider === "groq"
                    ? "https://console.groq.com/keys"
                    : "https://aistudio.google.com/apikey",
                ).catch(() => setError("Couldn’t open the provider website."));
              }}
            />
            <Button
              label="Provider details"
              variant="ghost"
              small
              onPress={() => {
                void Linking.openURL(
                  provider === "groq"
                    ? "https://console.groq.com/docs/your-data"
                    : "https://ai.google.dev/gemini-api/terms",
                ).catch(() => setError("Couldn’t open the provider website."));
              }}
            />
          </View>
        </View>
      )}
      {(!!saved || !!shared) && (
        <Button
          label="Open Psyduck chat"
          onPress={() => router.replace("/chat")}
        />
      )}
    </Workflow>
  );
}

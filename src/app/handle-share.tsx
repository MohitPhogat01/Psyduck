import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { z } from "zod";
import { Workflow } from "../components/workflows";
import { Button, Field, Heading, Txt } from "../components/ui";
import { InlineOptions } from "../components/filters";
import { useStore } from "../lib/store";
import { useUI } from "../components/shell";
import { makeEntry, newId } from "../lib/model";
import { useFormDraft } from "../lib/form-draft";
import { incomingText, clearIncomingShare } from "../lib/incoming-share";
import { proposedLink } from "../lib/share-link";
const schema = z.object({
  text: z.string().max(10000),
  title: z.string().max(160),
  destination: z.enum(["note", "wish"]),
});
export default function HandleShare() {
  const { incoming } = useLocalSearchParams<{ incoming?: string }>();
  return <ShareForm key={incoming || "manual"} />;
}
function ShareForm() {
  const [entryId] = useState(newId);
  const store = useStore();
  const ui = useUI();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [initial] = useState(() => {
    let text = "";
    try {
      text = incomingText().slice(0, 10000);
    } catch {}
    return {
      text,
      title: proposedLink(text)?.title || "",
      destination: "wish" as const,
    };
  });
  const draft = useFormDraft(
    "incoming-link",
    initial,
    (v): v is z.infer<typeof schema> => schema.safeParse(v).success,
    initial.text || "manual",
  );
  const value = draft.value;
  const link = proposedLink(value.text);
  const exit = () =>
    router.canGoBack() ? router.back() : router.replace("/saved");
  return (
    <Workflow title="Save a link" back={exit}>
      <Heading size={26}>Keep this for later.</Heading>
      <Txt>Check the title and choose where it belongs.</Txt>
      {!!(error || draft.error) && (
        <Txt accessibilityRole="alert">{error || draft.error}</Txt>
      )}
      {draft.ready && (
        <>
          <Field
            label="Link or shared text"
            value={value.text}
            multiline
            maxLength={10000}
            placeholder="https://…"
            onChangeText={(text) =>
              draft.setValue({
                ...value,
                text,
                title: proposedLink(text)?.title || value.title,
              })
            }
          />
          <Field
            label="Title"
            value={value.title}
            maxLength={160}
            onChangeText={(title) => draft.setValue({ ...value, title })}
          />
          <View style={{ gap: 10 }}>
            <Txt>Save to</Txt>
            <InlineOptions
              label="Destination"
              value={value.destination}
              onChange={(destination) =>
                draft.setValue({
                  ...value,
                  destination: destination as "note" | "wish",
                })
              }
              options={[
                { value: "wish", label: "Wishlist" },
                { value: "note", label: "Notes" },
              ]}
            />
          </View>
          {link && <Txt>{link.url}</Txt>}
          <Button
            label={busy ? "Saving…" : "Save link"}
            disabled={busy || !link || !value.title.trim()}
            onPress={() => {
              if (!link) return;
              setBusy(true);
              store.saveEntry(
                makeEntry(value.destination, {
                  id: entryId,
                  title: value.title.trim(),
                  url: link.url,
                  note: value.destination === "note" ? value.text : "",
                }),
              );
              void draft
                .clear()
                .then(() => {
                  clearIncomingShare();
                  router.replace("/saved");
                  ui.notify("Link saved.");
                })
                .catch(() => {
                  setError(
                    "Link was saved, but the share draft could not be cleared.",
                  );
                })
                .finally(() => setBusy(false));
            }}
          />
          <Button
            label="Discard shared link"
            variant="ghost"
            disabled={busy}
            onPress={() =>
              void draft
                .clear()
                .then(() => {
                  clearIncomingShare();
                  exit();
                })
                .catch(() => setError("Couldn’t discard the draft. Try again."))
            }
          />
        </>
      )}
    </Workflow>
  );
}

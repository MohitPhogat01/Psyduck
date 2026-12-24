import { View } from "react-native";
import { colors as c, fonts as f } from "../theme";
import { LockKeyhole, Trash2 } from "./icons";
import { Button, Txt, s } from "./ui";

export function DraftFooter({
  status,
  onDiscard,
  disabled = false,
}: {
  status: string;
  onDiscard?: () => void;
  disabled?: boolean;
}) {
  return (
    <View
      testID="draft-footer"
      style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 14, gap: 8 }}
    >
      <View
        style={[
          s.row,
          { flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
        ]}
      >
        <View style={{ flex: 1, minWidth: 140, gap: 5 }}>
          <View style={[s.row, { gap: 6 }]}>
            <LockKeyhole size={13} color={c.muted} />
            <Txt style={{ fontFamily: f.medium, fontSize: 12, color: c.muted }}>
              Private on this device
            </Txt>
          </View>
          <Txt
            accessibilityLiveRegion="polite"
            style={{ fontSize: 12, color: c.muted }}
          >
            {status}
          </Txt>
        </View>
        {onDiscard && (
          <Button
            small
            label="Discard draft"
            icon={Trash2}
            variant="danger"
            disabled={disabled}
            onPress={onDiscard}
          />
        )}
      </View>
    </View>
  );
}

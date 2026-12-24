import { router } from "expo-router";
import { Empty } from "../components/ui";
import { Page } from "../components/screens";
export default function NotFound() {
  return (
    <Page>
      <Empty
        title="Page not found"
        detail="Return to your tasks."
        action="Back to Today"
        onPress={() => router.replace("/")}
      />
    </Page>
  );
}

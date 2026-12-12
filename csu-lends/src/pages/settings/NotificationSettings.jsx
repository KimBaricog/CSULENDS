import PushToggle from "../../components/PushToggle";
import {
  SettingsGroup,
  SettingsRow,
  SettingsShell,
} from "../../components/settings/SettingsUI";

const BACK = { to: "/settings", label: "Settings" };

export default function NotificationSettings() {
  return (
    <SettingsShell title="Notifications" back={BACK}>
      <SettingsGroup
        title="Push notifications"
        footer="This setting is for this device only. Turn it on on each phone or computer where you want alerts."
      >
        <PushToggle />
      </SettingsGroup>

      <SettingsGroup
        title="In the app"
        footer="Requests, replies, accepted loans and due dates always appear in the bell, even with push notifications off."
      >
        <SettingsRow
          icon="bell"
          tone="red"
          label="See all notifications"
          to="/notifications"
        />
      </SettingsGroup>
    </SettingsShell>
  );
}

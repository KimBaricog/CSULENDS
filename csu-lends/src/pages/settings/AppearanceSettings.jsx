import ThemePicker from "../../components/ThemePicker";
import {
  SettingsGroup,
  SettingsShell,
} from "../../components/settings/SettingsUI";

const BACK = { to: "/settings", label: "Settings" };

export default function AppearanceSettings() {
  return (
    <SettingsShell title="Appearance" back={BACK}>
      <SettingsGroup
        title="Theme"
        footer="System follows the light or dark setting of your phone or computer. Your choice is saved on this device."
      >
        <div className="st-block">
          <ThemePicker />
        </div>
      </SettingsGroup>
    </SettingsShell>
  );
}

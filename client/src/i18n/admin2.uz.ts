import common from "./uz/common";
import settings from "./uz/settings";
import logs from "./uz/logs";
import security from "./uz/security";

export default { ...common, securityPage: security, settingsPage: settings, logsPage: logs };

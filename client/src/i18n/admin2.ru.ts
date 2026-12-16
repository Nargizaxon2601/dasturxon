import common from "./ru/common";
import settings from "./ru/settings";
import logs from "./uz/logs";
import security from "./ru/security";

export default { ...common, securityPage: security, settingsPage: settings, logsPage: logs };

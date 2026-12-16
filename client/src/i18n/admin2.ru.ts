import common from "./ru/common";
import settings from "./ru/settings";
import logs from "./uz/logs";
import backup from "./uz/backup";
import security from "./ru/security";

export default { ...common, securityPage: security, settingsPage: settings, logsPage: logs, backupPage: backup };

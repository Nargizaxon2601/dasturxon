import common from "./ru/common";
import settings from "./ru/settings";
import logs from "./uz/logs";
import backup from "./uz/backup";
import catalog from "./uz/catalog";
import integrations from "./uz/integrations";
import license from "./uz/license";
import security from "./ru/security";

export default { ...common, securityPage: security, settingsPage: settings, logsPage: logs, backupPage: backup, catalogPage: catalog, integrationsPage: integrations, licensePage: license };

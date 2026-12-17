
# PsyDB

EVA-CCP web application to support the organizational workflow of studies.


## Deployment Overview

There are two variants for setting up **PsyDB**:

1. **Docker (Recommended)**
   Uses `docker-compose` for containerized deployment.

2. **Manual SystemD Installation**
   Installs PsyDB directly onto the host system using `systemd` service files.

### Database

- **MongoDB** is used as the backend database.

### HTTPS and SSL

- PsyDB **does not handle SSL encryption** directly.
- It is designed to run **behind an HTTPS reverse proxy**, such as **Nginx**.

### Email Support

- To send emails (e.g. for new account registration), you must **provide an SMTP server**.

### Deployment Files Structure

The `deploy/` directory contains all relevant tools and helpers for setting up PsyDB.

- `docker/`: files related to **docker-based installation**
- `systemd/`: files related to **manual systemd installation**
- `common/`: files shared between both installation methods, including:
  - distribution configuration files
  - initializer data dumps
  - general helper scripts


## Installation

### SystemD-Based Deployment

#### System Requirements

| Component         | Recommended Option                   |
| ----------------- | ------------------------------------ |
| Operating System  | Ubuntu 22.04 LTS                     |
| Runtime           | Node.js 18.x LTS                     |
| Database          | MongoDB 6.x / 5.x / 4.x              |
| Reverse Proxy     | Nginx 1.27.x                         |

#### Setup Instructions

##### 1. Clone the Repository

```sh
git clone https://github.com/ccp-eva/psydb.git ./psydb-repo
```

##### 2. Run the Installation Script

For Ubuntu, an installation script is located at:

```
psydb-repo/deploy/systemd/install-ubuntu.sh
```

This script performs the following setup steps:

- installs MongoDB and sets the default port to `47017`
- installs Node.js
- installs Nginx and copies the no-SSL config from the `dist/` folder to `/etc`
- creates the `/srv/psydb-deployment` directory and copies the repository there
- creates a `psydb` system group and user
- copies `psydb.service` to `/usr/lib/systemd/system`
- installs Node.js packages and builds the UI
- enables the `psydb` and `nginx` services via `systemd`
- copies initializer dumps and helper scripts (`make-dump.sh`, `restore-dump.sh`)
- copies distribution configuration files to their appropriate locations


execute the script via
```sh
./psydb-repo/deploy/systemd/install-ubuntu.sh /srv/psydb-deployment
```

> **Note**: For further configuration (e.g., enabling SSL in Nginx or tuning MongoDB), please consult the official documentation for those components.

##### 3. Initialize the Database

To perform a minimal initialization with only an admin account:

```sh
cd /srv/psydb-deployment
./restore-dump.sh ./mongodb-dumps/init-minimal
```

To create a testing instance with dummy data:

```sh
./restore-dump.sh ./mongodb-dumps/init-childlab-with-dummy-data
```

##### 4. Configuration

Edit the configuration file:

```sh
$EDITOR ./psydb-src/config/config.js
```
> **Note**: For more information refer to the configuration section

##### 5. Start Services

After configuration, start the remaining services:

```sh
sudo systemctl start psydb
sudo systemctl start nginx
```

##### TL;DR

```sh
    cd ~/
    git clone https://github.com/ccp-eva/psydb.git ./psydb-repo
    ./psydb-repo/deploy/systemd/install-ubuntu.sh /srv/psydb-deployment
    
    cd /srv/psydb-deployment
    ./restore-dump.sh ./mongodb-dumps/init-minimal
    
    $EDITOR ./psydb-src/config/config.js

    # sudo systemctl start psydb
    # sudo systemctl start nginx
```

### Docker

**TODO**
## Configuration

- The default configuration is located at:  
  `deploy/common/dist-configs/psydb/config.js`
- This is a JavaScript file that exports an object, similar in structure to JSON.
- Use it as a template for your own environment-specific configurations.

> **Security Note:** Always replace placeholder secrets and keys with strong, environment-specific values before deploying to production.

### Database Configuration (`db`)

```js
db: {
    url: 'mongodb://mongodb:27017/psydb',
    dbName: 'psydb',
    useUnifiedTopology: true,
}
```

- **url**: MongoDB connection URI.  
- **dbName**: Database name to use.
- **useUnifiedTopology**: Enables unified topology in MongoDB driver.

> See [MongoDB connection docs](https://www.mongodb.com/docs/drivers/node/v3.6/fundamentals/connection/connect/) form more options.
> Currently using Node.js MongoDB driver version **3.6**.

### Session Configuration (`session`, `sessionSig`)

```js
session: {
    key: 'koa:sess-dist',
}
```

- **key**: Cookie key used by Koa session middleware.

> See [koa-session](https://www.npmjs.com/package/koa-session) for more options.
> The value of `signed` will be determined automatically by default and uses `sessionSig.keys`

Sessions are stored in the database (`personnelSession`), the cookie only
contains a random key. Changing a password ends all other sessions of that user,
or all of them when it was set by other staff.

```js
sessionSig: {
    keys: [...],
    digest: 'sha256'
}
```

- **keys**: List of keys used for signing cookies.
- **digest**: Signature digest algorithm.

> See [Koa Documentation](https://github.com/koajs/koa/blob/master/docs/api/index.md#appkeys) for more information.

Keys/Secrets can be generated with:

```bash
dd if=/dev/urandom bs=1M count=1 status=none | sha512sum -b | awk '{print $1}'
```

### SMTP Configuration (`smtp`)

```js
smtp: {
    senderEmail: 'psydb-noreply@example.com',
    host: 'mailhog',
    port: 1025,
    secure: false,
    // auth: { user, pass }
}
```

- **senderEmail**: E-Mail address used as sender in the envelope.
- Other config options are passed directly to [Nodemailer](https://nodemailer.com/smtp/).
- Defaults target [MailHog](https://github.com/mailhog/MailHog) for development.
- Uncomment and configure `auth` for production environments using authenticated SMTP.

### API Key Authentication (`apiKeyAuth`)

```js
apiKeyAuth: {
    isEnabled: true,
    allowedIps: ['::/0']
}
```

- **isEnabled**: Enables or disables API key-based auth.
- **allowedIps**: Trusted IP ranges.

> API keys are managed in the database and can be enabled/disabled via the UI.

### Two-Factor Authentication (`twoFactorAuth`)

```js
twoFactorAuth: {
    email: { isEnabled: true },
    authenticator: {
        isEnabled: true,
        encryptionKey: '...',
        enableRecoveryCodes: true,
    },
}
```

- **email**: Sends a code via e-mail on sign-in (requires `smtp`).
- **authenticator**: Codes from an authenticator app (TOTP).
- **authenticator.encryptionKey**: Encrypts the authenticator secrets in the
  database. Required when the authenticator is enabled (at least 32 characters),
  the API does not start without it. Generate one with `openssl rand -base64 48`.
- **authenticator.enableRecoveryCodes**: Users get one-time recovery codes when
  setting up an authenticator (default: `true`). When disabled, existing
  recovery codes stop working as well, and users who lost access to their
  authenticator have to get it reset by other staff.

> Only root users can reset the authenticator, set the password, or change the
> e-mails of a root user. Have at least two root users when disabling recovery
> codes.

> Keep a backup of `encryptionKey`, separate from the database dumps. When it is
> lost or changed, codes from existing authenticators stop working. Users can
> then only sign in with a recovery code (if enabled), or after their authenticator was reset.

Both methods can be enabled independently:

| `email` | `authenticator` | Sign-in |
| --- | --- | --- |
| off | off | Password only. |
| on | off | Everyone gets a code via e-mail. |
| off | on | Everyone needs an authenticator; users without one have to set it up on their next sign-in. |
| on | on | Users can set up an authenticator in the account functions and then use it instead of e-mail; everyone else gets a code via e-mail. |

The authenticator of a user can be reset by staff who are allowed to set
passwords of other staff members. Verify who is asking before doing so: when the
authenticator is the only method, whoever signs in next with the password can
set up a new one.

Resetting an authenticator also signs the user out everywhere. When users remove
or replace their own authenticator, all their other sessions end. API keys are
not affected.

### Password Policy (`passwordPolicy`)

```js
passwordPolicy: {
    minScore: 3,
},
```

- **minScore**: Minimum strength score (0-4) a new password needs, as
  estimated by [zxcvbn](https://github.com/zxcvbn-ts/zxcvbn) (default: `3`,
  "safely unguessable"). Applies when users change their own password and when
  staff set a password manually.

NOTE: Passwords can be 72 bytes at most due to bcrypt limitations.

### Internationalization (`i18n`)

```js
i18n: {
    enableI18NSelect: true,
    defaultLanguage: 'en',
    defaultLocaleCode: 'en-US',
}
```

- Enables language and locale selection by users.
- Supported languages: `'en'`, `'de'`
- Supported locales: `'en-US'`, `'en-GB'`, `'de-DE'`

### Lab Methods (`enabledLabMethods`)

```js
enabledLabMethods: [
    'inhouse',
    'away-team',
    // 'online-video-call',
    // 'online-survey',
    // 'apestudies-wkprc-default',
    // 'manual-only-participation'
]
```

- List of enabled lab methods. Comment/uncomment to modify.
- `'manual-only-participation'` refers to the field-site workflow.

### Branding and UI Options

```js
branding: { /* a branding object */ },
disableLogoOverlay: false,
dev_enableStagingBanner: false,
dev_copyNoticeGreyscale: true,
dev_enableForeignIdRefLinkInForms: false,
```

- **branding**: An object containing branding information, see `psydb-common-config/psydb-default-branding/index.js`
- **disableLogoOverlay**: Hide/show logo overlay text on login.
- **dev_enableStagingBanner**: Shows a banner to indicate staging mode.
- **dev_copyNoticeGreyscale**: Use greyscale or color copy watermark.
- **dev_enableForeignIdRefLinkInForms**: Wether links to referenced records should be shown in record edit forms, only the details shows links.

### Development & Experimental Flags

```js
dev_enableDangerousCRTFieldOps: false,
dev_enableCSVSubjectImport: false,
dev_enableCSVParticipationImport: false,
dangerously_disablePasswordStrengthCheck: false,
```

- **dev_enableDangerousCRTFieldOps**: Enables changing committed CRT field settings (use with caution).
- **dev_enableCSVSubjectImport**: Enables importing subject data from CSV files.
- **dev_enableCSVParticipationImport**: Enables importing participation data from CSV files.
- **dangerously_disablePasswordStrengthCheck**: Skips the strength score and
  "same as current password" checks, e.g. to use simple passwords on a local
  development setup. Never enable this in production.
## Upgrading

How to upgrade an existing installation depends on the deployment variant.

### SystemD-Based Deployment

#### TL;DR

```sh
# stop services
sudo systemctl stop nginx
sudo systemctl stop psydb

# also stop all other related jobs e.g. from cron

cd /srv/psydb-deployment/

# create a database backup
./make-dump.sh

# update repo
git pull
git checkout 0.98.0 # or whichever version you want

# update node modules
node ./common/scripts/install-run-rush.js update

# build ui
cd ./packages/psydb-ui
npm run build

cd /srv/psydb-deployment/

sudo systemctl start psydb
sudo systemctl start nginx

# reenable related jobs

```

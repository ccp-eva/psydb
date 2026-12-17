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

Passwords must also be at most 72 bytes long (bcrypt ignores everything after
that) and differ from the current password.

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

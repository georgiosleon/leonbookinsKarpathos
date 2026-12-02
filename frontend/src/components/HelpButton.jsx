import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n.jsx';

const HELP_SECTIONS = ['installation', 'operations', 'support'];

export function HelpButton() {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('installation');
  const [diagnostics, setDiagnostics] = useState('');
  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);
  const [diagnosticsError, setDiagnosticsError] = useState('');
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const { t } = useLanguage();

  useEffect(() => {
    if (!open || section !== 'support' || diagnostics) return undefined;
    let active = true;
    setDiagnosticsLoading(true);
    setDiagnosticsError('');
    fetch('/api/v1/diagnostics')
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status}).`);
        return response.text();
      })
      .then((text) => {
        if (active) setDiagnostics(text);
      })
      .catch(() => {
        if (active) setDiagnosticsError(t('Could not load support information.'));
      })
      .finally(() => {
        if (active) setDiagnosticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, section, diagnostics, t]);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      } else if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [open]);

  const backupCommands = {
    docker: 'docker compose exec app java -jar /app/app.jar db backup --database /data/bookings.db --encrypt',
    jar: 'java -jar target/leonbookinsKarpathos-2.0.2.jar db backup --database ./bookings.db --encrypt',
  };
  const restoreCommands = {
    docker: 'docker compose exec app java -jar /app/app.jar db restore --database /data/bookings.db --input /data/backups/<file>.sqlite3.enc',
    jar: 'java -jar target/leonbookinsKarpathos-2.0.2.jar db restore --database ./bookings.db --input ./backups/<file>.sqlite3.enc',
  };
  const lanCommands = {
    docker: 'BOOKING_HOST_ADDRESS=0.0.0.0 docker compose up -d',
    jar: 'SERVER_ADDRESS=0.0.0.0 SPRING_PROFILES_ACTIVE=prod java -jar target/leonbookinsKarpathos-2.0.2.jar',
  };

  async function copyCommand(command) {
    try { await navigator.clipboard.writeText(command); } catch {}
  }

  function handleTabKeyDown(event, currentSection) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const currentIndex = HELP_SECTIONS.indexOf(currentSection);
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (currentIndex + delta + HELP_SECTIONS.length) % HELP_SECTIONS.length;
    const nextSection = HELP_SECTIONS[nextIndex];
    setSection(nextSection);
    document.getElementById(`help-${nextSection}-tab`)?.focus();
  }

  return (
    <>
      <button type="button" className="button button-muted help-button" onClick={() => setOpen(true)}>
        {t('Help')}
      </button>
      {open && (
        <div className="dialog-backdrop help-backdrop" role="presentation">
          <section
            ref={dialogRef}
            className="help-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-dialog-heading"
          >
            <header className="help-dialog-heading">
              <div>
                <p className="eyebrow">{t('Leon Bookings')}</p>
                <h2 id="help-dialog-heading">{t('Application help')}</h2>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                className="button button-muted"
                onClick={() => setOpen(false)}
              >
                {t('Close')}
              </button>
            </header>

            <nav className="help-tabs" role="tablist" aria-label={t('Help sections')}>
              <button
                id="help-installation-tab"
                type="button"
                role="tab"
                tabIndex={section === 'installation' ? 0 : -1}
                aria-selected={section === 'installation'}
                aria-controls="help-installation"
                onClick={() => setSection('installation')}
                onKeyDown={(event) => handleTabKeyDown(event, 'installation')}
              >
                {t('Installation')}
              </button>
              <button
                id="help-operations-tab"
                type="button"
                role="tab"
                tabIndex={section === 'operations' ? 0 : -1}
                aria-selected={section === 'operations'}
                aria-controls="help-operations"
                onClick={() => setSection('operations')}
                onKeyDown={(event) => handleTabKeyDown(event, 'operations')}
              >
                {t('Operations')}
              </button>
              <button
                id="help-support-tab"
                type="button"
                role="tab"
                tabIndex={section === 'support' ? 0 : -1}
                aria-selected={section === 'support'}
                aria-controls="help-support"
                onClick={() => setSection('support')}
                onKeyDown={(event) => handleTabKeyDown(event, 'support')}
              >
                {t('Support')}
              </button>
            </nav>

            <div className="help-dialog-content">
              <div
                id="help-installation"
                role="tabpanel"
                aria-labelledby="help-installation-tab"
                hidden={section !== 'installation'}
              >
                <section>
                  <h3>{t('Install and start')}</h3>
                  <ol>
                    <li>{t('Use Docker Compose or a direct Maven/JAR run from the project. Docker Compose requires Docker and a configured .env file.')}</li>
                    <li>{t('Configure seed account credentials through environment variables before first startup (APP_ADMIN_*, APP_OPERATOR_*, APP_GUEST_*). Passwords must be at least 12 characters; the built-in default is rejected in production.')}</li>
                    <li>{t('Start the application, then sign in with a configured account. The SQLite database is bookings.db in the working directory unless configured otherwise.')}</li>
                    <li>{t('For production runs, set SPRING_PROFILES_ACTIVE=prod and configure APP_LICENSE_PUBLIC_KEY explicitly.')}</li>
                  </ol>
                </section>

                <section>
                  <h3>{t('First-run checklist')}</h3>
                  <ol>
                    <li>{t('Set strong administrator/operator/guest seed passwords before first startup.')}</li>
                    <li>{t('Sign in as ADMIN, copy the Installation ID, and paste the signed license key to activate.')}</li>
                    <li>{t('Open Manage rooms and cars and create the first room or vehicle you rent.')}</li>
                    <li>{t('Create an encrypted backup and store it away from the application folder, with the passphrase stored separately.')}</li>
                  </ol>
                </section>

                <section>
                  <h3>{t('License activation')}</h3>
                  <p>{t('Production builds use a configured production public key and cannot use the dev license bypass; dev/test builds may use APP_LICENSE_BYPASS=true.')}</p>
                </section>

                <section>
                  <h3>{t('Roles and access')}</h3>
                  <div className="report-table-wrap" role="region" aria-label={t('Roles and access')}>
                    <table className="report-table">
                      <thead>
                        <tr>
                          <th>{t('Capability')}</th>
                          <th>{t('ADMIN')}</th>
                          <th>{t('OPERATOR')}</th>
                          <th>{t('GUEST')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td>{t('View all bookings')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td></tr>
                        <tr><td>{t('Create/edit/delete bookings')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td><td>{t('No')}</td></tr>
                        <tr><td>{t('View reports / export')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td><td>{t('No')}</td></tr>
                        <tr><td>{t('Manage rooms & cars')}</td><td>{t('Yes')}</td><td>{t('No')}</td><td>{t('No')}</td></tr>
                        <tr><td>{t('Manage users')}</td><td>{t('Yes')}</td><td>{t('No')}</td><td>{t('No')}</td></tr>
                        <tr><td>{t('Activate/manage license & customer')}</td><td>{t('Yes')}</td><td>{t('No')}</td><td>{t('No')}</td></tr>
                        <tr><td>{t('Support')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td><td>{t('Yes')}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p>{t('The system prevents removing, deactivating, or deleting the last active ADMIN and the last active OPERATOR account.')}</p>
                </section>

                <section>
                  <h3>{t('Optional LAN access')}</h3>
                  <ol>
                    <li>{t('The app is local-only by default. For Docker Compose, set BOOKING_HOST_ADDRESS=0.0.0.0 in .env and restart. For a direct prod run, set SERVER_ADDRESS=0.0.0.0 before starting the app.')}</li>
                    <li>{t('On another device on the same trusted network, open http://<host-lan-ip>:8080. The host must remain on and the firewall must allow port 8080 only from trusted devices.')}</li>
                    <li>{t('LAN access uses the same host database and user accounts. The app does not provide HTTPS; do not expose it directly to the internet. Use encrypted backups to share data, not a live database file over a network share.')}</li>
                  </ol>
                  <h4>{t('Docker Compose')}</h4>
                  <pre><code>{lanCommands.docker}</code></pre>
                  <h4>{t('Direct JAR / Maven')}</h4>
                  <pre><code>{lanCommands.jar}</code></pre>
                </section>

                <section>
                  <h3>{t('Application analysis and design')}</h3>
                  <ul>
                    <li>{t('The React frontend provides booking, reports, resources, and user-management screens. It communicates with the backend using same-origin HTTP/JSON.')}</li>
                    <li>{t('Spring Boot separates REST controllers, service/business rules, and Spring Data JPA repositories. Security is database-backed with role-based authorization and CSRF protection for browser writes.')}</li>
                    <li>{t('SQLite stores users, bookings, the managed room/vehicle catalog, and licensing data. Flyway manages schema migrations and Hibernate validates the schema at startup; DatabaseInitializer seeds missing default accounts only.')}</li>
                    <li>{t('Active/Paid overlap checks are enforced by the backend and have separate room and vehicle settings. Cancelled bookings are retained but do not reserve availability.')}</li>
                  </ul>
                </section>
              </div>

              <div
                id="help-operations"
                role="tabpanel"
                aria-labelledby="help-operations-tab"
                hidden={section !== 'operations'}
              >
                <section>
                  <h3>{t('Basic usage')}</h3>
                  <ol>
                    <li>{t('Sign in with your assigned account. Available actions depend on your role.')}</li>
                    <li>{t('Choose Rooms or Cars & bikes. Select a timeline item to review details; operators can create, edit, or delete bookings.')}</li>
                    <li>{t('Use Reports to review/export bookings (ADMIN/OPERATOR). Use Manage rooms and cars and Manage users for admin operations.')}</li>
                  </ol>
                </section>

                <section>
                  <h3>{t('Creating, updating, and cancelling bookings')}</h3>
                  <p>{t('Operators can create bookings with required fields and Save as new booking. To update/cancel, select a booking, switch to Update mode, make changes, and choose Update booking. Set Status to Cancelled to keep the record without blocking availability; deleting removes it permanently.')}</p>
                </section>

                <section>
                  <h3>{t('Booking validations')}</h3>
                  <ul>
                    <li>{t('Name, guest count, agency, resource, arrival date, departure date, and status are required.')}</li>
                    <li>{t('The selected resource must be active and managed for the chosen booking type.')}</li>
                    <li>{t('Guest count must be a positive number. Arrival and departure must be valid dates, and departure must be after arrival.')}</li>
                    <li>{t('If provided, email must be valid. Charge, commission, and received amounts cannot be negative.')}</li>
                    <li>{t('Status must be Active, Paid, or Cancelled. Active/Paid date overlaps for the same resource are rejected when that resource-type rule is enabled.')}</li>
                  </ul>
                </section>

                <section>
                  <h3>{t('Prepare for an application update')}</h3>
                  <p>{t('Stop the app and create an encrypted backup before installing an update. Test the new version against a copy of the database, verify recent bookings/resources/users, then upgrade the live installation. Keep the backup until verification is complete.')}</p>
                </section>

                <section>
                  <h3>{t('Back up the database')}</h3>
                  <ol>
                    <li>{t('Stop or keep the app running as needed; SQLite backup can run while open. Keep backups outside the live app folder.')}</li>
                    <li>{t('Run the encrypted backup command below. It prompts twice for a passphrase and creates a timestamped .sqlite3.enc file under backups.')}</li>
                    <li>{t('Store the encrypted backup and passphrase separately through a trusted channel. The passphrase cannot be recovered if lost.')}</li>
                  </ol>
                  <h4>{t('Docker Compose')}</h4>
                  <div className="help-command">
                    <pre><code>{backupCommands.docker}</code></pre>
                    <button type="button" className="button button-muted" onClick={() => copyCommand(backupCommands.docker)}>{t('Copy')}</button>
                  </div>
                  <h4>{t('Direct JAR / Maven')}</h4>
                  <div className="help-command">
                    <pre><code>{backupCommands.jar}</code></pre>
                    <button type="button" className="button button-muted" onClick={() => copyCommand(backupCommands.jar)}>{t('Copy')}</button>
                  </div>
                  <p>{t('For Docker, the database is typically /data/bookings.db inside the container. For direct runs, use the configured bookings.db path.')}</p>
                </section>

                <section className="help-warning">
                  <h3>{t('Important')}</h3>
                  <p>{t('The backup is encrypted with AES-256-GCM. Keep the passphrase private and separate from the backup file. The app does not email or upload backups. Verify the backup file exists and copy it to safe storage.')}</p>
                </section>

                <section>
                  <h3>{t('Restore an encrypted backup')}</h3>
                  <p>{t('Stop the application before restoring. Run the restore command with the encrypted .sqlite3.enc file. Confirm restore and enter the same passphrase. A pre-restore copy of the current database is saved.')}</p>
                  <h4>{t('Docker Compose')}</h4>
                  <div className="help-command">
                    <pre><code>{restoreCommands.docker}</code></pre>
                    <button type="button" className="button button-muted" onClick={() => copyCommand(restoreCommands.docker)}>{t('Copy')}</button>
                  </div>
                  <h4>{t('Direct JAR / Maven')}</h4>
                  <div className="help-command">
                    <pre><code>{restoreCommands.jar}</code></pre>
                    <button type="button" className="button button-muted" onClick={() => copyCommand(restoreCommands.jar)}>{t('Copy')}</button>
                  </div>
                  <p>{t('Replace the backup filename with the actual backup file. Restore only after stopping the application.')}</p>
                </section>
              </div>

              <div
                id="help-support"
                role="tabpanel"
                aria-labelledby="help-support-tab"
                hidden={section !== 'support'}
              >
                <section>
                  <h3>{t('Support')}</h3>
                  <p>{t('Diagnostic information for troubleshooting.')}</p>
                  <h4>{t('Troubleshooting')}</h4>
                  <ul>
                    <li>{t('License activation required: sign in as ADMIN and activate with the Installation ID, or set APP_LICENSE_BYPASS=true for dev/test only.')}</li>
                    <li>{t('Invalid license key: confirm it matches the Installation ID and correct public key.')}</li>
                    <li>{t('Database migration/startup issue: back up bookings.db and review logs; only V1-baselined/current schemas are supported, and pre-V1 DBs must be exported/reimported or upgraded outside the supported path.')}</li>
                    <li>{t('Backup/restore: stop the app before restore, verify on a copy, and keep passphrases separate.')}</li>
                    <li>{t('Need help: download the Support bundle and include app version, steps, and logs.')}</li>
                  </ul>
                  <p className="feedback">{t('Review the support bundle before sharing: log masking is best-effort and may leave install IDs, customer names, or other personal data.')}</p>
                </section>

                <section>
                  <h3>{t('Supported platforms and support policy')}</h3>
                  <ul>
                    <li>{t('Supported deployment modes are Docker Compose and direct Maven/JAR runs.')}</li>
                    <li>{t('Docker Compose is recommended for self-hosted use; direct JAR runs require JDK 25 and proper prod configuration.')}</li>
                    <li>{t('Support covers the current and previous release and V1-baselined/current SQLite schemas.')}</li>
                    <li>{t('Pre-V1 databases, custom builds, channel sync, payments, email/SMS, and cloud sync are not supported.')}</li>
                    <li>{t('The one-time price includes 12 months of updates and setup help; continued support after that is by agreement.')}</li>
                  </ul>
                  {diagnosticsLoading ? <p role="status">{t('Loading...')}</p> : null}
                  {diagnosticsError ? <p className="feedback feedback-error" role="alert">{diagnosticsError}</p> : null}
                  {!diagnosticsLoading && !diagnosticsError && diagnostics ? (
                    <pre><code>{diagnostics}</code></pre>
                  ) : null}
                </section>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

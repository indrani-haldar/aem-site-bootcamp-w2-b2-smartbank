# Sample AEM project template

This is a project template for AEM-based applications. It is intended as a best-practice set of examples as well as a potential starting point to develop your own functionality.

## Modules

The main parts of the template are:

* [core:](core/README.md) Java bundle containing all core functionality like OSGi services, listeners or schedulers, as well as component-related Java code such as servlets or request filters.
* [it.tests:](it.tests/README.md) Java based integration tests
* [ui.apps:](ui.apps/README.md) contains the /apps (and /etc) parts of the project, ie JS&CSS clientlibs, components, and templates
* [ui.content:](ui.content/README.md) contains sample content using the components from the ui.apps
* ui.config: contains runmode specific OSGi configs for the project
* [ui.frontend:](ui.frontend.general/README.md) an optional dedicated front-end build mechanism (general Webpack project)
* [ui.tests:](ui.tests/README.md) Cypress based UI tests (for other frameworks check [aem-test-samples](https://github.com/adobe/aem-test-samples) repository
* all: a single content package that embeds all of the compiled modules (bundles and content packages) including any vendor dependencies
* analyse: this module runs analysis on the project which provides additional validation for deploying into AEMaaCS

## How to build

To build all the modules run in the project root directory the following command with Maven 3:

    mvn clean install

To build all the modules and deploy the `all` package to a local instance of AEM, run in the project root directory the following command:

    mvn clean install -PautoInstallSinglePackage

Or to deploy it to a publish instance, run

    mvn clean install -PautoInstallSinglePackagePublish

Or alternatively

    mvn clean install -PautoInstallSinglePackage -Daem.port=4503

Or to deploy only the bundle to the author, run

    mvn clean install -PautoInstallBundle

Or to deploy only a single content package, run in the sub-module directory (i.e `ui.apps`)

    mvn clean install -PautoInstallPackage

## Documentation

The build process also generates documentation in the form of README.md files in each module directory for easy reference. Depending on the options you select at build time, the content may be customized to your project.

## Customer login demo (local Quickstart only)

The flow is HTL form -> JavaScript -> resource-type Sling servlet -> OSGi
`AuthenticationService` -> `https://dummyjson.com/auth/login` -> local
`HttpSession` -> dashboard. DummyJSON is a public test service, not a banking
identity provider. Use only its public dummy accounts, never real credentials.
The form accepts a **username**, not an email address.

Deploy with the existing local Maven configuration:

```powershell
mvn -pl core -am install -PautoInstallBundle
mvn -pl ui.apps,ui.content install -PautoInstallPackage
```

Open <http://localhost:4502/content/smartbank/us/en/login.html?wcmmode=disabled>.
The dashboard is at
<http://localhost:4502/content/smartbank/us/en/dashboard.html?wcmmode=disabled>.
On author, sign into AEM first; customer login is separate from AEM author login.
Sample pages use the dedicated `customer-account` template, with one shared site
header/footer and no duplicate page-title component. It reuses the homepage's
authored experience fragments at
`/content/experience-fragments/smartbank/us/sb_header/master` and
`/content/experience-fragments/smartbank/us/sb_footer/master`; those authored
fragments must be present in the target environment. The login and dashboard
reuse the existing Inter typography, neutral surfaces, charcoal buttons and
CSS design tokens. Their layouts stack on mobile with readable inputs and
44-pixel-minimum controls. Both pages are hidden from automatic primary
navigation; use the header's Login action rather than adding authentication
utility pages to the product navigation.
Content installation uses merge mode and does not overwrite existing authored
pages. If those page names already exist, add the Login/Customer Dashboard
components to those pages' editable containers instead, or explicitly select
`/conf/smartbank/settings/wcm/templates/customer-account` as their `cq:template`
when migrating the earlier demo pages. Do not change the general-purpose
page-content template: other authored pages may depend on it. Allow these
components in the template policy if adding them through the editor.

Login's dialog selects the dashboard page; Dashboard's dialog selects the login
page. Defaults use the sample pages above. Redirects accept only same-origin
pages under `/content/smartbank/`. The component-local clientlib supplies scoped
CSS and JavaScript; no frontend rebuild is needed.

The servlet is registered for `smartbank/components/login` and
`smartbank/components/dashboard`, with selector `auth` and extension `json`.
For example:

```text
/content/smartbank/us/en/login/jcr:content/root/container/container/login.auth.json
/content/smartbank/us/en/dashboard/jcr:content/root/container/container/dashboard.auth.json
```

| Method | Input | Result |
| --- | --- | --- |
| POST | Form fields `action=login`, `username`, `password` | `{"success":true,"customer":{"id":1,"name":"Test Customer","email":"customer@example.test"}}` |
| GET | Session cookie | Same customer result, or HTTP 401 when not logged in |
| POST | Form field `action=logout` | Invalidates the session; `{"success":true}` |

Failures return `{"success":false,"message":"..."}`: HTTP 400 for invalid input,
401 for invalid credentials/expired sessions, 403 for missing or cross-origin
POST Origin, and 502 for provider/network/response failures. The browser sends
AEM's CSRF token when present and same-origin cookies. Do not disable AEM's
CSRF or referrer filters. The service sends JSON to DummyJSON with
`expiresInMins=30`, uses five-second connection/read timeouts, rejects redirects
and oversized responses, and does not forward upstream cookies to the browser.

Successful login replaces the previous local session. Only verified customer
ID/name/email are retained, not passwords or API tokens. Sessions expire after
30 minutes idle **or** 30 minutes from login. Profile responses are `no-store`;
customer data is fetched after page load rather than embedded in cacheable HTML.
Logout clears the server session, and subsequent profile requests return 401.
The generic dashboard HTML is public; its customer data endpoint is protected.
This does not grant AEM repository permissions or protect unrelated content.

**Limitations:** HttpSession is node-local and can be lost on restart or routing
to another publish node. This demo is not production-ready or suitable for
banking. AEM Cloud needs a supported identity provider and shared/token-based
session design, HTTPS with Secure/HttpOnly/SameSite session-cookie configuration,
rate limiting and appropriate audit controls. Dispatcher/CDN support is not
enabled by this change: do not expose/cache these JSON endpoints in production
without explicit filtering and cache-bypass rules. Do not put credentials in
source, browser storage, logs, URLs, or component properties.

Run backend regressions with `mvn -pl core -am test`. Run the customer browser
spec from `ui.tests/test-module` with
`npm test -- --spec cypress/e2e/customer-login.cy.js`. Set
`CYPRESS_CUSTOMER_USERNAME` and `CYPRESS_CUSTOMER_PASSWORD` in your local
environment to a public DummyJSON test account to enable the happy-path test;
otherwise it is explicitly skipped. Existing AEM author environment settings
apply. The spec checks rejection, profile persistence on reload, and logout.

## Testing

There are three levels of testing contained in the project:

### Unit tests

This show-cases classic unit testing of the code contained in the bundle. To
test, execute:

    mvn clean test

### Integration tests

This allows running integration tests that exercise the capabilities of AEM via
HTTP calls to its API. To run the integration tests, run:

    mvn clean verify -Plocal

Test classes must be saved in the `src/main/java` directory (or any of its
subdirectories), and must be contained in files matching the pattern `*IT.java`.

The configuration provides sensible defaults for a typical local installation of
AEM. If you want to point the integration tests to different AEM author and
publish instances, you can use the following system properties via Maven's `-D`
flag.

| Property              | Description                                         | Default value           |
|-----------------------|-----------------------------------------------------|-------------------------|
| `it.author.url`       | URL of the author instance                          | `http://localhost:4502` |
| `it.author.user`      | Admin user for the author instance                  | `admin`                 |
| `it.author.password`  | Password of the admin user for the author instance  | `admin`                 |
| `it.publish.url`      | URL of the publish instance                         | `http://localhost:4503` |
| `it.publish.user`     | Admin user for the publish instance                 | `admin`                 |
| `it.publish.password` | Password of the admin user for the publish instance | `admin`                 |

The integration tests in this archetype use the [AEM Testing
Clients](https://github.com/adobe/aem-testing-clients) and showcase some
recommended [best
practices](https://github.com/adobe/aem-testing-clients/wiki/Best-practices) to
be put in use when writing integration tests for AEM.

## Static Analysis

The `analyse` module performs static analysis on the project for deploying into AEMaaCS. It is automatically
run when executing

    mvn clean install

from the project root directory. Additional information about this analysis and how to further configure it
can be found here https://github.com/adobe/aemanalyser-maven-plugin

### UI tests

They will test the UI layer of your AEM application using Cypress framework.

Check README file in `ui.tests` module for more details.

Examples of UI tests in different frameworks can be found here: https://github.com/adobe/aem-test-samples

## ClientLibs

The frontend module is made available using an [AEM ClientLib](https://helpx.adobe.com/experience-manager/6-5/sites/developing/using/clientlibs.html). When executing the NPM build script, the app is built and the [`aem-clientlib-generator`](https://github.com/wcm-io-frontend/aem-clientlib-generator) package takes the resulting build output and transforms it into such a ClientLib.

A ClientLib will consist of the following files and directories:

- `css/`: CSS files which can be requested in the HTML
- `css.txt` (tells AEM the order and names of files in `css/` so they can be merged)
- `js/`: JavaScript files which can be requested in the HTML
- `js.txt` (tells AEM the order and names of files in `js/` so they can be merged
- `resources/`: Source maps, non-entrypoint code chunks (resulting from code splitting), static assets (e.g. icons), etc.

## Simplified Index Management

If you're building for AEM as a Cloud Service, this project includes a `diff.index` under
`ui.apps/src/main/content/jcr_root/_oak_index` ([documentation](https://oak-indexing.github.io/oakTools/simplified.html)).
Packaging it triggers a benign Maven build warning from the `jackrabbit-nodetypes` validator
(`... is not allowed as child of node with potential default types [nt:folder] ... /oak:index/diff.index`),
because `/oak:index`'s real node type isn't declared in any content package. It's a known false
positive and safe to ignore.

## Maven settings

The project comes with the auto-public repository configured. To setup the repository in your Maven settings, refer to:

    http://helpx.adobe.com/experience-manager/kb/SetUpTheAdobeMavenRepository.html

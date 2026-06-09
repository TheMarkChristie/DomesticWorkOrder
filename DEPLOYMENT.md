# Domestic Work Order PCF — Deployment & Prerequisites

## 1. Schema prerequisite (do first)
Create a lookup on the Functional Location pointing to the domestic contact:
- Table: **Functional Location** (`msdyn_functionallocation`)
- New column: **Contact** — data type **Lookup**, related table **Contact**
- Schema name: **`prx3_contactid`** (so the relationship is `prx3_contact_msdyn_functionallocation` 1:N)
- Add it to the `FieldServiceStarterKit` (or your working) solution and publish.

The control resolves the actual lookup navigation property name at runtime, so exact casing isn't critical — but the **attribute logical name must be `prx3_contactid`**.

> Everything else the control uses already exists: `prx3_customertype`, `prx3_domesticcontactid`, `msdyn_serviceaccount`, `msdyn_billingaccount`, `msdyn_functionallocation`, contact/account address + `prx3_schedulingaccount` + `prx3_fieldserviceaccountid`, FS-setting `prx3_domesticfunctionallocationtypeid`, and the hidden N:N `msdyn_msdyn_functionallocation_account`.

## 2. Push the control
```powershell
$pac = "$env:LOCALAPPDATA\Microsoft\PowerAppsCLI\pac.cmd"
& $pac pcf push --publisher-prefix prx3   # run from C:\PCF\SmartGrid\DomesticWorkOrder
```
(Targets the active auth profile — confirm it's **FieldServiceDec / p3fsdev** with `pac auth list`.)

## 3. Configure on the Work Order form
Add the **Domestic Work Order** control to the **`prx3_customertype`** field, then map each bound property to its column:
| Control property | Bind to column |
|---|---|
| customerType (primary) | `prx3_customertype` |
| domesticContact | `prx3_domesticcontactid` |
| serviceAccount | `msdyn_serviceaccount` |
| billingAccount | `msdyn_billingaccount` |
| functionalLocation | `msdyn_functionallocation` |

Show the control on **Web / Phone / Tablet**. **Hide** the now-redundant OOB lookup fields (`prx3_domesticcontactid`, `msdyn_serviceaccount`, `msdyn_billingaccount`, `msdyn_functionallocation`) — the panel owns them.

## 4. Retire the conflicting JS (avoid double-firing)
In `prx3_/scripts/msdyn_workorder.js` (or the form's event handlers), the PCF now owns this logic — remove/disable just these:
- the **OnChange** registration for `prx3_customertype` → `OnCustomerTypeChange`
- the **OnChange** registration for `prx3_domesticcontactid` → `OnDomesticContactChange`
- the FL lookup override `OverrideDefaultFieldServiceAccountBehavior`

**Keep** the vulnerable-customer banner (`ShowHideCustomerVulnerability`) and repeat-WO banner (`ShowHideRepeatWorkOrderNotification`) — these are independent and can later be split into their own web resource.

The `EnsureValidDomestic` plugin (pre-validation on WO create/update) stays as a server-side guard; the control produces data that satisfies it.

## Behaviour notes / assumptions baked in
- Email + phone are copied to the fake service account **on creation** only (existing accounts aren't overwritten).
- New domestic account name = contact full name; **all** new FL names = `<address line 1>, <postcode>`.
- Domestic contact's address is written back to the contact, and to the account **only if the account's `address1_line1` is empty**.
- Commercial service-account picker hides accounts where `prx3_schedulingaccount = true` (the auto-created domestic ones).
- Created records (account/FL + N:N link) are committed immediately via Web API; the Work Order's own lookup fields commit when the WO is saved.

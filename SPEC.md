# Domestic Work Order PCF — Build Spec

Control on `msdyn_workorder` (Dev – Field Service / `p3fsdev`). React + Fluent UI v9, field control bound to `prx3_customertype`. Guided panel that replaces the OOB customer/account/FL lookups and orchestrates create/link in the background.

## Schema (grounded against the org)
- `prx3_customertype` (global optionset): **0 = Commercial, 1 = Domestic**
- WO lookups: `prx3_domesticcontactid`→contact, `msdyn_serviceaccount`/`msdyn_billingaccount`→account, `msdyn_functionallocation`→FL
- Contact: `prx3_domesticcustomer` (bool), `prx3_fieldserviceaccountid`→account, `emailaddress1`, `telephone1`, `address1_line1/city/county/postalcode/country`
- Account: `prx3_schedulingaccount` (bool), `emailaddress1`, `telephone1`, `address1_line1/city/county/postalcode/country`
- FL `msdyn_functionallocation`: `msdyn_address1/2/3`, `msdyn_addressname`, `msdyn_city`, `msdyn_stateorprovince`, `msdyn_country`, `msdyn_postalcode`, `msdyn_functionallocationtype`→type, `msdyn_parentfunctionallocation`→FL
- FS settings `msdyn_fieldservicesetting` (single row): `prx3_domesticfunctionallocationtypeid`→functionallocationtype
- **N:N account⇄FL:** `msdyn_msdyn_functionallocation_account` (intersect on accountid + msdyn_functionallocationid) — the "hidden" link
- **NEW (prerequisite):** lookup `prx3_contactid` on `msdyn_functionallocation` → contact (1:N)

## Domestic flow (prx3_customertype = 1)
1. Show contact picker filtered `prx3_domesticcustomer = true`; hide service/billing account.
2. On contact select, read `prx3_fieldserviceaccountid`:
   - has account → use it; else create `account {name: fullname, prx3_schedulingaccount: true, emailaddress1, telephone1}` (copy from contact), write `prx3_fieldserviceaccountid` back to contact.
   - set `msdyn_serviceaccount` + `msdyn_billingaccount` to that account.
3. Find domestic FL for the contact (`prx3_contactid`) or its fake service account (N:N), of the domestic type from FS-setting:
   - found → set `msdyn_functionallocation`, show address read-only.
   - not found → **prompt for address**; create FL (domestic type, name = `line1, postcode`, address fields), set `prx3_contactid` = contact, associate to account via N:N; also write address back to the contact and (if account address1 empty) to the account; set FL on WO.

## Commercial flow (prx3_customertype = 0)
1. Show service-account picker filtered `prx3_schedulingaccount = false`; show billing account.
2. On account select, FL picker filtered to FLs associated to that account via the N:N (hierarchy-aware via `msdyn_parentfunctionallocation`).
3. FL missing → prompt for address; create FL (name = `line1, postcode`), associate to account via N:N; if account `address1_line1` empty, fill account address; set FL on WO.

## Integration / coexistence
- Declare `<feature-usage>` WebAPI (CRUD). N:N associate + anything CRUD can't do → same-origin `fetch` (`POST {origin}/api/data/v9.2/accounts(<id>)/msdyn_msdyn_functionallocation_account/$ref`).
- Existing `prx3_/scripts/msdyn_workorder.js`: neutralise `OnCustomerTypeChange` + `OnDomesticContactChange` handlers at deploy (PCF owns these). Keep vulnerable-customer + repeat-WO banners. Plugin `EnsureValidDomestic` stays as server-side guard.
- Deploy: `pac pcf push --publisher-prefix prx3` to Dev – Field Service.

import { Address, Cols, EntitySet, FlAccountNN, LookupOption, LookupValue, Nav, Table, flName } from "./schema";

type WebApi = ComponentFramework.WebApi;

export interface ContactRecord {
    id: string;
    fullName: string;
    email?: string;
    phone?: string;
    fieldServiceAccountId?: string;
    fieldServiceAccountName?: string;
    vulnerable?: boolean;
    vulnerableConfirmedOn?: string;
    address: Address | null;
}

export interface AccountRecord {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    hasAddressLine1: boolean;
    address: Address | null;
}

export interface FlRecord {
    id: string;
    name: string;
    address: Address | null;
}

const apiVersion = "9.2";

export class DataService {
    private readonly webApi: WebApi;
    private readonly baseUrl: string;
    private flNavCache: Record<string, string> | null = null;

    constructor(webApi: WebApi) {
        this.webApi = webApi;
        this.baseUrl = `${window.location.origin}/api/data/v${apiVersion}`;
    }

    private static esc(term: string): string {
        return term.replace(/'/g, "''");
    }

    private static toAddress(r: Record<string, unknown>, c: typeof Cols.contact | typeof Cols.account): Address | null {
        const line1 = r[c.addressLine1] as string | undefined;
        const postalCode = r[c.postalCode] as string | undefined;
        if (!line1 && !postalCode) return null;
        return {
            line1: line1 ?? "",
            line2: (r[c.addressLine2] as string) ?? undefined,
            city: (r[c.city] as string) ?? undefined,
            county: (r[c.county] as string) ?? undefined,
            postalCode: postalCode ?? "",
            country: (r[c.country] as string) ?? undefined,
        };
    }

    // ---- Field Service Settings (single row) ----
    async getDomesticFlTypeId(): Promise<string | null> {
        const res = await this.webApi.retrieveMultipleRecords(
            Table.fieldServiceSetting,
            `?$select=_${Cols.fsSetting.domesticFlTypeId}_value&$top=1`
        );
        if (!res.entities.length) return null;
        return (res.entities[0][`_${Cols.fsSetting.domesticFlTypeId}_value`] as string) ?? null;
    }

    // ---- Contacts ----
    async searchDomesticContacts(term: string): Promise<LookupOption[]> {
        const c = Cols.contact;
        const t = DataService.esc(term);
        const text = term
            ? ` and (contains(${c.fullName},'${t}') or contains(${c.phone},'${t}') or contains(${c.email},'${t}'))`
            : "";
        const filter = `${c.domesticCustomer} eq true${text}`;
        const res = await this.webApi.retrieveMultipleRecords(
            Table.contact,
            `?$select=${c.id},${c.fullName},${c.phone},${c.email}&$filter=${filter}&$top=50&$orderby=${c.fullName}`
        );
        return res.entities.map((e) => ({
            id: e[c.id] as string,
            name: (e[c.fullName] as string) ?? "",
            entityType: Table.contact,
            right: [(e[c.phone] as string) ?? "", (e[c.email] as string) ?? ""].filter(Boolean),
        }));
    }

    async markContactDomestic(id: string): Promise<void> {
        await this.webApi.updateRecord(Table.contact, id, { [Cols.contact.domesticCustomer]: true });
    }

    async getContactAccountId(contactId: string): Promise<string | null> {
        const field = `_${Cols.contact.fieldServiceAccountId}_value`;
        const r = await this.webApi.retrieveRecord(Table.contact, contactId, `?$select=${field}`);
        return (r[field] as string) ?? null;
    }

    // Reconcile with the legacy JS: it creates the scheduling account on contact-change, so poll
    // for the account to appear on the contact rather than creating a competing duplicate.
    async waitForContactAccount(contactId: string, timeoutMs = 4000, intervalMs = 500): Promise<string | null> {
        const attempts = Math.max(1, Math.floor(timeoutMs / intervalMs));
        for (let i = 0; i < attempts; i++) {
            const id = await this.getContactAccountId(contactId);
            if (id) return id;
            await new Promise((resolve) => setTimeout(resolve, intervalMs));
        }
        return null;
    }

    // Copy contact email/phone onto the account (the legacy JS doesn't). Only sets values passed in.
    async updateAccountContactInfo(accountId: string, email?: string, phone?: string): Promise<void> {
        const payload: Record<string, unknown> = {};
        if (email) payload[Cols.account.email] = email;
        if (phone) payload[Cols.account.phone] = phone;
        if (Object.keys(payload).length) await this.webApi.updateRecord(Table.account, accountId, payload);
    }

    async getContact(id: string): Promise<ContactRecord | null> {
        const c = Cols.contact;
        const select =
            `${c.id},${c.fullName},${c.email},${c.phone},_${c.fieldServiceAccountId}_value,` +
            `${c.vulnerable},${c.vulnerableConfirmedOn},${c.addressLine1},${c.addressLine2},` +
            `${c.city},${c.county},${c.postalCode},${c.country}`;
        const expand = `${c.fieldServiceAccountId}($select=${Cols.account.id},${Cols.account.name})`;
        const r = await this.webApi.retrieveRecord(Table.contact, id, `?$select=${select}&$expand=${expand}`);
        if (!r) return null;
        const fsAccount = (r[c.fieldServiceAccountId] as { accountid?: string; name?: string }) ?? undefined;
        return {
            id: r[c.id] as string,
            fullName: (r[c.fullName] as string) ?? "",
            email: (r[c.email] as string) ?? undefined,
            phone: (r[c.phone] as string) ?? undefined,
            fieldServiceAccountId: fsAccount?.accountid,
            fieldServiceAccountName: fsAccount?.name,
            vulnerable: (r[c.vulnerable] as boolean) ?? false,
            vulnerableConfirmedOn: (r[c.vulnerableConfirmedOn] as string) ?? undefined,
            address: DataService.toAddress(r, c),
        };
    }

    // ---- Accounts ----
    async searchServiceAccounts(term: string): Promise<LookupOption[]> {
        const a = Cols.account;
        const t = DataService.esc(term);
        // Commercial picker hides the auto-created domestic scheduling accounts.
        const text = term ? ` and (contains(${a.name},'${t}') or contains(${a.phone},'${t}'))` : "";
        const filter = `(${a.schedulingAccount} eq false or ${a.schedulingAccount} eq null)${text}`;
        const res = await this.webApi.retrieveMultipleRecords(
            Table.account,
            `?$select=${a.id},${a.name},${a.phone}&$expand=${a.primaryContactId}($select=${Cols.contact.fullName})&$filter=${filter}&$top=50&$orderby=${a.name}`
        );
        return res.entities.map((e) => {
            const pc = e[a.primaryContactId] as { fullname?: string } | undefined;
            return {
                id: e[a.id] as string,
                name: (e[a.name] as string) ?? "",
                entityType: Table.account,
                right: [pc?.fullname ?? "", (e[a.phone] as string) ?? ""].filter(Boolean),
            };
        });
    }

    async getAccount(id: string): Promise<AccountRecord | null> {
        const a = Cols.account;
        const select =
            `${a.id},${a.name},${a.email},${a.phone},${a.addressLine1},${a.addressLine2},` +
            `${a.city},${a.county},${a.postalCode},${a.country}`;
        const r = await this.webApi.retrieveRecord(Table.account, id, `?$select=${select}`);
        if (!r) return null;
        return {
            id: r[a.id] as string,
            name: (r[a.name] as string) ?? "",
            email: (r[a.email] as string) ?? undefined,
            phone: (r[a.phone] as string) ?? undefined,
            hasAddressLine1: !!(r[a.addressLine1] as string),
            address: DataService.toAddress(r, a),
        };
    }

    async createSchedulingAccount(name: string, email?: string, phone?: string): Promise<string> {
        const data: Record<string, unknown> = {
            [Cols.account.name]: name,
            [Cols.account.schedulingAccount]: true,
        };
        if (email) data[Cols.account.email] = email;
        if (phone) data[Cols.account.phone] = phone;
        const created = await this.webApi.createRecord(Table.account, data);
        return created.id.replace(/[{}]/g, "");
    }

    async updateAccountAddress(accountId: string, addr: Address): Promise<void> {
        await this.webApi.updateRecord(Table.account, accountId, this.accountAddressPayload(addr));
    }

    private accountAddressPayload(addr: Address): Record<string, unknown> {
        const a = Cols.account;
        return {
            [a.addressLine1]: addr.line1,
            [a.addressLine2]: addr.line2 ?? null,
            [a.city]: addr.city ?? null,
            [a.county]: addr.county ?? null,
            [a.postalCode]: addr.postalCode,
            [a.country]: addr.country ?? null,
        };
    }

    async setContactFieldServiceAccount(contactId: string, accountId: string): Promise<void> {
        await this.webApi.updateRecord(Table.contact, contactId, {
            [`${Nav.contact.fieldServiceAccount}@odata.bind`]: `/${EntitySet.account}(${accountId})`,
        });
    }

    async updateContactAddress(contactId: string, addr: Address): Promise<void> {
        const c = Cols.contact;
        await this.webApi.updateRecord(Table.contact, contactId, {
            [c.addressLine1]: addr.line1,
            [c.addressLine2]: addr.line2 ?? null,
            [c.city]: addr.city ?? null,
            [c.county]: addr.county ?? null,
            [c.postalCode]: addr.postalCode,
            [c.country]: addr.country ?? null,
        });
    }

    // ---- Functional Locations ----
    async getFunctionalLocationsForAccount(accountId: string, typeId?: string): Promise<FlRecord[]> {
        const f = Cols.fl;
        const select = `${f.id},${f.name},${f.address1},${f.address2},${f.city},${f.stateOrProvince},${f.postalCode},${f.country}`;
        let filter = `${FlAccountNN}/any(o:o/${Cols.account.id} eq ${accountId})`;
        if (typeId) filter += ` and _${f.typeId}_value eq ${typeId}`;
        const res = await this.webApi.retrieveMultipleRecords(
            Table.functionalLocation,
            `?$select=${select}&$filter=${filter}&$top=50`
        );
        return res.entities.map((e) => DataService.mapFl(e));
    }

    async getFunctionalLocationForContact(contactId: string, typeId?: string): Promise<FlRecord | null> {
        const f = Cols.fl;
        const select = `${f.id},${f.name},${f.address1},${f.address2},${f.city},${f.stateOrProvince},${f.postalCode},${f.country}`;
        let filter = `_${f.contactId}_value eq ${contactId}`;
        if (typeId) filter += ` and _${f.typeId}_value eq ${typeId}`;
        const res = await this.webApi.retrieveMultipleRecords(
            Table.functionalLocation,
            `?$select=${select}&$filter=${filter}&$top=1`
        );
        return res.entities.length ? DataService.mapFl(res.entities[0]) : null;
    }

    // Inline search for functional locations. typeId = only that type (domestic); excludeTypeId = anything but that type incl. untyped (commercial).
    async searchFunctionalLocations(
        term: string,
        opts: { typeId?: string | null; excludeTypeId?: string | null }
    ): Promise<LookupOption[]> {
        const f = Cols.fl;
        const conds: string[] = [];
        if (term) {
            const t = DataService.esc(term);
            conds.push(`(contains(${f.name},'${t}') or contains(${f.address1},'${t}') or contains(${f.postalCode},'${t}'))`);
        }
        if (opts.typeId) conds.push(`_${f.typeId}_value eq ${opts.typeId}`);
        if (opts.excludeTypeId)
            conds.push(`(_${f.typeId}_value ne ${opts.excludeTypeId} or _${f.typeId}_value eq null)`);
        const filter = conds.length ? `&$filter=${conds.join(" and ")}` : "";
        const res = await this.webApi.retrieveMultipleRecords(
            Table.functionalLocation,
            `?$select=${f.id},${f.name},${f.address1},${f.postalCode}${filter}&$top=50&$orderby=${f.name}`
        );
        return res.entities.map((e) => ({
            id: e[f.id] as string,
            name: (e[f.name] as string) ?? "",
            entityType: Table.functionalLocation,
            right: [(e[f.address1] as string) ?? "", (e[f.postalCode] as string) ?? ""].filter(Boolean),
        }));
    }

    // Accounts already associated to a functional location via the hidden N:N.
    async getFunctionalLocationAccounts(flId: string): Promise<LookupValue[]> {
        const r = await this.webApi.retrieveRecord(
            Table.functionalLocation,
            flId,
            `?$select=${Cols.fl.id}&$expand=${FlAccountNN}($select=${Cols.account.id},${Cols.account.name})`
        );
        const list = (r[FlAccountNN] as { accountid?: string; name?: string }[]) ?? [];
        return list
            .filter((a) => a.accountid)
            .map((a) => ({ id: a.accountid!, name: a.name ?? "", entityType: Table.account }));
    }

    async getFunctionalLocation(id: string): Promise<FlRecord | null> {
        const f = Cols.fl;
        const select = `${f.id},${f.name},${f.address1},${f.address2},${f.city},${f.stateOrProvince},${f.postalCode},${f.country}`;
        const r = await this.webApi.retrieveRecord(Table.functionalLocation, id, `?$select=${select}`);
        return r ? DataService.mapFl(r) : null;
    }

    // Link an existing FL to a contact (domestic) via the prx3_contactid lookup.
    async setFunctionalLocationContact(flId: string, contactId: string): Promise<void> {
        const nav = await this.getFlNavProps();
        if (!nav.contact) return;
        await this.webApi.updateRecord(Table.functionalLocation, flId, {
            [`${nav.contact}@odata.bind`]: `/${EntitySet.contact}(${contactId})`,
        });
    }

    private static mapFl(e: Record<string, unknown>): FlRecord {
        const f = Cols.fl;
        const line1 = e[f.address1] as string | undefined;
        const postalCode = e[f.postalCode] as string | undefined;
        return {
            id: e[f.id] as string,
            name: (e[f.name] as string) ?? "",
            address:
                line1 || postalCode
                    ? {
                          line1: line1 ?? "",
                          city: (e[f.city] as string) ?? undefined,
                          county: (e[f.stateOrProvince] as string) ?? undefined,
                          postalCode: postalCode ?? "",
                          country: (e[f.country] as string) ?? undefined,
                      }
                    : null,
        };
    }

    /**
     * Create a functional location with the given address, type and (optional) contact link,
     * then associate it to the account via the hidden N:N. Returns the new FL as a LookupValue.
     */
    async createFunctionalLocation(
        addr: Address,
        typeId: string | null,
        accountId: string,
        contactId?: string
    ): Promise<LookupValue> {
        const f = Cols.fl;
        const name = flName(addr);
        const nav = await this.getFlNavProps();
        const data: Record<string, unknown> = {
            [f.name]: name,
            [f.addressName]: name,
            [f.address1]: addr.line1,
            [f.city]: addr.city ?? null,
            [f.stateOrProvince]: addr.county ?? null,
            [f.postalCode]: addr.postalCode,
            [f.country]: addr.country ?? null,
        };
        if (addr.line2) data[f.address2] = addr.line2;
        if (typeId && nav.type) data[`${nav.type}@odata.bind`] = `/${EntitySet.functionalLocationType}(${typeId})`;
        if (contactId && nav.contact) data[`${nav.contact}@odata.bind`] = `/${EntitySet.contact}(${contactId})`;

        const created = await this.webApi.createRecord(Table.functionalLocation, data);
        const flId = created.id.replace(/[{}]/g, "");
        await this.associateFlToAccount(flId, accountId);
        return { id: flId, name, entityType: Table.functionalLocation };
    }

    // N:N associate — context.webAPI is CRUD-only, so use same-origin fetch ($ref).
    async associateFlToAccount(flId: string, accountId: string): Promise<void> {
        const res = await fetch(`${this.baseUrl}/${EntitySet.account}(${accountId})/${FlAccountNN}/$ref`, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "OData-MaxVersion": "4.0",
                "OData-Version": "4.0",
            },
            body: JSON.stringify({
                "@odata.id": `${this.baseUrl}/${EntitySet.functionalLocation}(${flId})`,
            }),
        });
        if (!res.ok && res.status !== 204) {
            // 412 = relationship already exists; ignore that, surface anything else.
            if (res.status !== 412) {
                throw new Error(`Failed to associate FL ${flId} to account ${accountId}: ${res.status} ${await res.text()}`);
            }
        }
    }

    // Resolve FL lookup navigation property names (casing differs from attribute logical name).
    private async getFlNavProps(): Promise<Record<string, string>> {
        if (this.flNavCache) return this.flNavCache;
        const map: Record<string, string> = {};
        try {
            const url =
                `${this.baseUrl}/EntityDefinitions(LogicalName='${Table.functionalLocation}')/ManyToOneRelationships` +
                `?$select=ReferencingAttribute,ReferencingEntityNavigationPropertyName`;
            const res = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } });
            if (res.ok) {
                const json = (await res.json()) as {
                    value: { ReferencingAttribute: string; ReferencingEntityNavigationPropertyName: string }[];
                };
                for (const rel of json.value) {
                    if (rel.ReferencingAttribute === Cols.fl.typeId) map.type = rel.ReferencingEntityNavigationPropertyName;
                    if (rel.ReferencingAttribute === Cols.fl.contactId) map.contact = rel.ReferencingEntityNavigationPropertyName;
                    if (rel.ReferencingAttribute === Cols.fl.parent) map.parent = rel.ReferencingEntityNavigationPropertyName;
                }
            }
        } catch {
            // fall through to manifest-declared best-guess nav props
        }
        this.flNavCache = {
            type: map.type ?? Nav.fl.type,
            contact: map.contact ?? Nav.fl.contact,
            parent: map.parent ?? Nav.fl.parent,
        };
        return this.flNavCache;
    }
}

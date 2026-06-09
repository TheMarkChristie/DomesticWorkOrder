// Central schema constants for the Domestic Work Order control.
// Grounded against the Dev - Field Service org (FieldServiceStarterKit solution).

export const CustomerType = {
    Commercial: 0,
    Domestic: 1,
} as const;

// Entity logical names
export const Table = {
    workOrder: "msdyn_workorder",
    contact: "contact",
    account: "account",
    functionalLocation: "msdyn_functionallocation",
    functionalLocationType: "msdyn_functionallocationtype",
    fieldServiceSetting: "msdyn_fieldservicesetting",
} as const;

// Entity set (plural) names for Web API
export const EntitySet = {
    contact: "contacts",
    account: "accounts",
    functionalLocation: "msdyn_functionallocations",
    functionalLocationType: "msdyn_functionallocationtypes",
    fieldServiceSetting: "msdyn_fieldservicesettings",
} as const;

// Hidden OOB N:N between account and functional location (account <-> FL)
export const FlAccountNN = "msdyn_msdyn_functionallocation_account";

export const Cols = {
    contact: {
        id: "contactid",
        fullName: "fullname",
        email: "emailaddress1",
        phone: "telephone1",
        domesticCustomer: "prx3_domesticcustomer",
        fieldServiceAccountId: "prx3_fieldserviceaccountid", // -> account
        vulnerable: "prx3_vulnerablecustomer",
        vulnerableConfirmedOn: "prx3_vulnerabilityconfirmedon",
        addressLine1: "address1_line1",
        addressLine2: "address1_line2",
        city: "address1_city",
        county: "address1_county",
        postalCode: "address1_postalcode",
        country: "address1_country",
    },
    account: {
        id: "accountid",
        name: "name",
        email: "emailaddress1",
        phone: "telephone1",
        primaryContactId: "primarycontactid", // -> contact (nav prop: primarycontactid)
        schedulingAccount: "prx3_schedulingaccount",
        addressLine1: "address1_line1",
        addressLine2: "address1_line2",
        city: "address1_city",
        county: "address1_county",
        postalCode: "address1_postalcode",
        country: "address1_country",
    },
    fl: {
        id: "msdyn_functionallocationid",
        name: "msdyn_name",
        addressName: "msdyn_addressname",
        address1: "msdyn_address1",
        address2: "msdyn_address2",
        address3: "msdyn_address3",
        city: "msdyn_city",
        stateOrProvince: "msdyn_stateorprovince",
        postalCode: "msdyn_postalcode",
        country: "msdyn_country",
        typeId: "msdyn_functionallocationtype", // -> functionallocationtype (lookup)
        parent: "msdyn_parentfunctionallocation", // -> FL (lookup)
        contactId: "prx3_contactid", // NEW custom lookup -> contact (1:N)
    },
    flType: {
        id: "msdyn_functionallocationtypeid",
        name: "msdyn_name",
    },
    fsSetting: {
        domesticFlTypeId: "prx3_domesticfunctionallocationtypeid", // -> functionallocationtype
    },
} as const;

// Navigation property names for @odata.bind on create/update
export const Nav = {
    fl: {
        type: "msdyn_FunctionalLocationType", // FL -> type
        parent: "msdyn_ParentFunctionalLocation", // FL -> parent FL (verify casing at build/runtime)
        contact: "prx3_ContactId", // FL -> contact (new lookup; nav prop casing to confirm)
    },
    contact: {
        fieldServiceAccount: "prx3_fieldserviceaccountid", // contact -> account
    },
} as const;

export interface Address {
    line1: string;
    line2?: string;
    city?: string;
    county?: string; // mapped to FL stateorprovince
    postalCode: string;
    country?: string;
}

export interface LookupValue {
    id: string;
    name: string;
    entityType: string;
}

// A search result with extra columns shown right-aligned in the inline lookup.
export interface LookupOption extends LookupValue {
    right?: string[];
}

export function flName(addr: Address): string {
    return [addr.line1, addr.postalCode].filter(Boolean).join(", ");
}

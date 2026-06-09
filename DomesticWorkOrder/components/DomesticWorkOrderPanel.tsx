import * as React from "react";
import {
    Button,
    Dialog,
    DialogActions,
    DialogBody,
    DialogContent,
    DialogSurface,
    DialogTitle,
    Divider,
    Field,
    FluentProvider,
    Link,
    MessageBar,
    MessageBarBody,
    Spinner,
    Text,
    makeStyles,
    tokens,
    webLightTheme,
    Theme,
} from "@fluentui/react-components";
import { Address, Cols, CustomerType, LookupOption, LookupValue, Table } from "../schema";
import { DataService, FlRecord } from "../dataService";
import { InlineLookup } from "./InlineLookup";
import { AddressForm } from "./AddressForm";
import { CustomerTypeToggle } from "./CustomerTypeToggle";
import { Stepper } from "./Stepper";

interface XrmNavLike {
    Navigation?: {
        openForm(o: {
            entityName: string;
            useQuickCreateForm?: boolean;
            entityId?: string;
            formParameters?: Record<string, unknown>;
        }): Promise<{ savedEntityReference?: { id: string; name?: string; entityType: string }[] }>;
    };
}
const getXrm = (): XrmNavLike | undefined => (window as unknown as { Xrm?: XrmNavLike }).Xrm;

// Open an existing record in a new form (used by the summary links).
const openRecord = (entityType: string, id: string) => {
    void getXrm()?.Navigation?.openForm({ entityName: entityType, entityId: id });
};

// Open the OOB Quick Create flyout and resolve to the created record (null if cancelled/unavailable).
// `defaults` pre-populates fields; if the platform rejects them (field not on the form) we retry plain.
const openQuickCreate = (entityName: string, defaults?: Record<string, unknown>): Promise<LookupValue | null> => {
    const nav = getXrm()?.Navigation;
    if (!nav || typeof nav.openForm !== "function") return Promise.resolve(null);
    const toLookup = (r: { savedEntityReference?: { id: string; name?: string }[] }): LookupValue | null => {
        const ref = r?.savedEntityReference?.[0];
        return ref ? { id: ref.id.replace(/[{}]/g, ""), name: ref.name ?? "", entityType: entityName } : null;
    };
    const plain = () => nav.openForm({ entityName, useQuickCreateForm: true }).then(toLookup).catch(() => null);
    if (!defaults) return plain();
    return nav.openForm({ entityName, useQuickCreateForm: true, formParameters: defaults })
        .then(toLookup)
        .catch(() => plain());
};

export interface PanelValues {
    domesticContact: LookupValue | null;
    serviceAccount: LookupValue | null;
    billingAccount: LookupValue | null;
    functionalLocation: LookupValue | null;
}

export type Patch = Partial<PanelValues & { customerType: number | null }>;

export interface PanelProps {
    data: DataService;
    customerType: number | null;
    values: PanelValues;
    disabled: boolean;
    theme?: Theme;
    onPatch: (patch: Patch) => void;
}

const useStyles = makeStyles({
    provider: { width: "100%" },
    root: {
        width: "100%",
        boxSizing: "border-box",
        padding: tokens.spacingVerticalM,
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacingVerticalM,
    },
    section: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalS },
    status: { display: "flex", alignItems: "center", gap: tokens.spacingHorizontalS },
    addr: {
        padding: tokens.spacingVerticalS,
        backgroundColor: tokens.colorNeutralBackground2,
        borderRadius: tokens.borderRadiusMedium,
        whiteSpace: "pre-line",
    },
    suggestions: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalXXS },
    suggestion: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        columnGap: tokens.spacingHorizontalM,
        flexWrap: "wrap",
        textAlign: "left",
        padding: `${tokens.spacingVerticalSNudge} ${tokens.spacingHorizontalS}`,
        border: `1px solid ${tokens.colorNeutralStroke2}`,
        borderRadius: tokens.borderRadiusMedium,
        backgroundColor: tokens.colorNeutralBackground1,
        color: tokens.colorNeutralForeground1,
        cursor: "pointer",
    },
    suggestionMeta: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
    summary: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacingVerticalXXS,
        padding: tokens.spacingVerticalS,
        backgroundColor: tokens.colorNeutralBackground2,
        borderRadius: tokens.borderRadiusMedium,
    },
    summaryRow: { display: "flex", gap: tokens.spacingHorizontalS, alignItems: "baseline" },
    summaryLabel: { minWidth: "120px", color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
});

const blankAddress = (): Address => ({ line1: "", postalCode: "" });

function formatAddress(a: Address): string {
    return [a.line1, a.line2, a.city, a.county, a.postalCode, a.country].filter(Boolean).join("\n");
}

function flToOption(f: FlRecord): LookupOption {
    return {
        id: f.id,
        name: f.name,
        entityType: Table.functionalLocation,
        right: f.address ? [f.address.line1, f.address.postalCode].filter(Boolean) : [],
    };
}

export const DomesticWorkOrderPanel: React.FC<PanelProps> = (props) => {
    const styles = useStyles();
    const { data, customerType, values, disabled } = props;

    const [status, setStatus] = React.useState<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [foundAddress, setFoundAddress] = React.useState<Address | null>(null);
    const [needAddress, setNeedAddress] = React.useState(false);
    const [draft, setDraft] = React.useState<Address>(blankAddress());
    const [suggestions, setSuggestions] = React.useState<LookupOption[]>([]);
    const [confirmFl, setConfirmFl] = React.useState<{ lookup: LookupValue; accounts: LookupValue[] } | null>(null);
    const [showAddressForm, setShowAddressForm] = React.useState(false);
    const [searched, setSearched] = React.useState(false);
    const [stepOverride, setStepOverride] = React.useState<number | null>(null);

    // Working context carried between selection and the create-address step.
    const ctx = React.useRef<{
        contactId?: string;
        accountId?: string;
        typeId?: string | null; // type to assign on create (domestic type, or null for commercial)
        domesticTypeId?: string | null; // the domestic FL type id, for filtering
        accountAddressEmpty: boolean;
    }>({ accountAddressEmpty: true });

    const isDomestic = customerType === CustomerType.Domestic;
    const isCommercial = customerType === CustomerType.Commercial;
    const busy = status !== null;
    // Once a contact/account is chosen the customer type is locked (switching would orphan the records).
    const typeLocked = !!values.domesticContact || !!values.serviceAccount;
    const propertyWord = isDomestic ? "domestic property" : "commercial property";

    // Guided steps: 1 = customer type, 2 = customer (contact/account), 3 = property/address.
    const hasType = customerType === CustomerType.Domestic || customerType === CustomerType.Commercial;
    const hasCustomer = isDomestic ? !!values.domesticContact : isCommercial ? !!values.serviceAccount : false;
    const autoStep = !hasType ? 1 : !hasCustomer ? 2 : 3;
    const currentStep = stepOverride ?? autoStep;
    const completedSteps = values.functionalLocation ? 3 : hasCustomer ? 2 : hasType ? 1 : 0;

    // Persistent summary of completed selections (shown as clickable record links).
    const customerRecord = isDomestic ? values.domesticContact : isCommercial ? values.serviceAccount : null;
    const flRecord = values.functionalLocation;
    const hasSummary = hasType || !!customerRecord || !!flRecord;

    const resetFlState = () => {
        setFoundAddress(null);
        setNeedAddress(false);
        setSuggestions([]);
        setConfirmFl(null);
        setShowAddressForm(false);
        setSearched(false);
        setStepOverride(null);
        setDraft(blankAddress());
        setError(null);
    };

    const run = async (label: string, fn: () => Promise<void>) => {
        setStatus(label);
        setError(null);
        try {
            await fn();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setStatus(null);
        }
    };

    // ---- Customer type ----
    const onTypeChange = (val: number) => {
        resetFlState();
        if (val === CustomerType.Domestic) {
            props.onPatch({ customerType: val, serviceAccount: null, billingAccount: null, functionalLocation: null });
        } else {
            props.onPatch({ customerType: val, domesticContact: null, functionalLocation: null });
        }
    };

    // ---- Domestic ----
    const onSelectContact = (lookup: LookupValue | null) => {
        resetFlState();
        props.onPatch({ domesticContact: lookup });
        if (!lookup) {
            props.onPatch({ serviceAccount: null, billingAccount: null, functionalLocation: null });
            return;
        }
        void run("Resolving customer…", async () => {
            const contact = await data.getContact(lookup.id);
            if (!contact) throw new Error("Contact not found.");
            ctx.current.contactId = contact.id;

            // Service account: reuse the contact's account. The legacy JS also creates one on contact
            // change, so wait for it to appear rather than creating a competing duplicate.
            let resolved = contact.fieldServiceAccountId ?? null;
            resolved ??= await data.waitForContactAccount(contact.id);
            let accountId: string;
            if (!resolved) {
                accountId = await data.createSchedulingAccount(contact.fullName, contact.email, contact.phone);
                await data.setContactFieldServiceAccount(contact.id, accountId);
                ctx.current.accountAddressEmpty = true;
            } else {
                accountId = resolved;
                const acc = await data.getAccount(accountId);
                ctx.current.accountAddressEmpty = !acc?.hasAddressLine1;
                // Ensure the contact's email/phone are on the account (the legacy JS doesn't copy them).
                await data.updateAccountContactInfo(
                    accountId,
                    !acc?.email ? contact.email : undefined,
                    !acc?.phone ? contact.phone : undefined
                );
            }
            ctx.current.accountId = accountId;
            const accountLookup: LookupValue = { id: accountId, name: contact.fullName, entityType: "account" };
            props.onPatch({ serviceAccount: accountLookup, billingAccount: accountLookup });

            // Functional location of the domestic type, by contact or by account (N:N).
            const typeId = await data.getDomesticFlTypeId();
            ctx.current.typeId = typeId;
            ctx.current.domesticTypeId = typeId;
            let fl = await data.getFunctionalLocationForContact(contact.id, typeId ?? undefined);
            fl ??= (await data.getFunctionalLocationsForAccount(accountId, typeId ?? undefined))[0] ?? null;

            if (fl) {
                props.onPatch({ functionalLocation: { id: fl.id, name: fl.name, entityType: "msdyn_functionallocation" } });
                setFoundAddress(fl.address);
                setNeedAddress(false);
            } else {
                setDraft(contact.address ?? blankAddress());
                setNeedAddress(true);
                if (contact.address?.postalCode || contact.address?.line1) {
                    const term = contact.address.postalCode || contact.address.line1;
                    setSuggestions(await data.searchFunctionalLocations(term, { typeId: typeId ?? undefined }));
                    setSearched(true);
                }
            }
        });
    };

    const onCreateContact = () => {
        void (async () => {
            // Pre-populate the new contact as a domestic customer (falls back to plain create if not on the form).
            const ref = await openQuickCreate(Table.contact, { [Cols.contact.domesticCustomer]: true });
            if (!ref) return;
            try {
                await data.markContactDomestic(ref.id);
            } catch {
                /* non-fatal: flag can be set manually */
            }
            onSelectContact(ref);
        })();
    };

    const onConfirmDomesticAddress = () => {
        const { contactId, accountId, typeId } = ctx.current;
        if (!contactId || !accountId) return;
        void run("Creating address & location…", async () => {
            const fl = await data.createFunctionalLocation(draft, typeId ?? null, accountId, contactId);
            props.onPatch({ functionalLocation: fl });
            await data.updateContactAddress(contactId, draft);
            // Domestic: always set the address on the (single) fake service account.
            await data.updateAccountAddress(accountId, draft);
            setFoundAddress(draft);
            setNeedAddress(false);
            setShowAddressForm(false);
        });
    };

    // ---- Commercial ----
    const onSelectAccount = (lookup: LookupValue | null) => {
        resetFlState();
        props.onPatch({ serviceAccount: lookup, billingAccount: lookup, functionalLocation: null });
        if (!lookup) return;
        void run("Loading locations…", async () => {
            const account = await data.getAccount(lookup.id);
            ctx.current.accountId = lookup.id;
            ctx.current.contactId = undefined;
            ctx.current.typeId = null;
            ctx.current.domesticTypeId = await data.getDomesticFlTypeId();
            ctx.current.accountAddressEmpty = !account?.hasAddressLine1;
            setDraft(account?.address ?? blankAddress());
            const fls = await data.getFunctionalLocationsForAccount(lookup.id);
            if (fls.length > 0) {
                // Surface the account's own locations as the same suggestion buttons.
                setSuggestions(fls.map(flToOption));
                setSearched(true);
            } else {
                setNeedAddress(true);
                if (account?.address?.postalCode || account?.address?.line1) {
                    const term = account.address.postalCode || account.address.line1;
                    setSuggestions(
                        await data.searchFunctionalLocations(term, { excludeTypeId: ctx.current.domesticTypeId })
                    );
                    setSearched(true);
                }
            }
        });
    };

    const onCreateAccount = () => {
        void (async () => {
            const ref = await openQuickCreate(Table.account);
            if (ref) onSelectAccount(ref);
        })();
    };

    // Pair an existing FL to the account (and contact for domestic), then set it on the WO.
    const linkExistingFl = async (lookup: LookupValue) => {
        const { contactId, accountId } = ctx.current;
        const fl = await data.getFunctionalLocation(lookup.id);
        if (accountId) await data.associateFlToAccount(lookup.id, accountId);
        if (contactId) await data.setFunctionalLocationContact(lookup.id, contactId);
        props.onPatch({ functionalLocation: { id: lookup.id, name: lookup.name, entityType: Table.functionalLocation } });
        setFoundAddress(fl?.address ?? null);
        setNeedAddress(false);
        setShowAddressForm(false);
        setSuggestions([]);
    };

    // Look up / pick an existing FL — warn first if it already belongs to another service account.
    const onSelectExistingFl = (lookup: LookupValue | null) => {
        if (!lookup) return;
        void run("Checking location…", async () => {
            const accounts = await data.getFunctionalLocationAccounts(lookup.id);
            const others = accounts.filter((a) => a.id !== ctx.current.accountId);
            if (others.length > 0) {
                setConfirmFl({ lookup, accounts: others });
                return;
            }
            await linkExistingFl(lookup);
        });
    };

    const confirmLinkFl = () => {
        const pending = confirmFl;
        setConfirmFl(null);
        if (pending) void run("Linking location…", () => linkExistingFl(pending.lookup));
    };

    // Domestic: only the domestic FL type. Commercial: everything that is NOT the domestic type (incl. untyped).
    const searchFls = (term: string) =>
        data.searchFunctionalLocations(
            term,
            isDomestic ? { typeId: ctx.current.domesticTypeId } : { excludeTypeId: ctx.current.domesticTypeId }
        );

    const onConfirmCommercialAddress = () => {
        const { accountId, accountAddressEmpty } = ctx.current;
        if (!accountId) return;
        void run("Creating location…", async () => {
            const fl = await data.createFunctionalLocation(draft, null, accountId);
            props.onPatch({ functionalLocation: fl });
            if (accountAddressEmpty) await data.updateAccountAddress(accountId, draft);
            setFoundAddress(draft);
            setNeedAddress(false);
            setShowAddressForm(false);
        });
    };

    const theme = props.theme ?? webLightTheme;

    const showReadOnlyProperty = !!values.functionalLocation && !needAddress;

    return (
        <FluentProvider theme={theme} className={styles.provider}>
            <div className={styles.root}>
                <Stepper
                    steps={["Customer type", "Customer", "Property"]}
                    current={currentStep}
                    completed={completedSteps}
                    maxReached={autoStep}
                    onStepClick={(n) => setStepOverride(n)}
                />
                <Divider />

                {hasSummary && (
                    <div className={styles.summary}>
                        {hasType && (
                            <div className={styles.summaryRow}>
                                <Text className={styles.summaryLabel}>Customer type</Text>
                                <Text size={200}>{isDomestic ? "Domestic" : "Commercial"}</Text>
                            </div>
                        )}
                        {customerRecord && (
                            <div className={styles.summaryRow}>
                                <Text className={styles.summaryLabel}>Customer</Text>
                                <Link onClick={() => openRecord(customerRecord.entityType, customerRecord.id)}>
                                    {customerRecord.name}
                                </Link>
                            </div>
                        )}
                        {flRecord && (
                            <div className={styles.summaryRow}>
                                <Text className={styles.summaryLabel}>Work Order Address</Text>
                                <Link onClick={() => openRecord(flRecord.entityType, flRecord.id)}>{flRecord.name}</Link>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 1 — customer type */}
                {currentStep === 1 && (
                    <Field label="Customer type" hint={typeLocked ? "Clear the selected customer to change this." : undefined}>
                        <CustomerTypeToggle
                            value={customerType}
                            disabled={disabled || busy || typeLocked}
                            onChange={onTypeChange}
                        />
                    </Field>
                )}

                {/* Step 2 — customer */}
                {currentStep === 2 && isDomestic && (
                    <div className={styles.section}>
                        <Field label="Customer" required>
                            <InlineLookup
                                placeholder="Look for a customer"
                                selected={values.domesticContact}
                                disabled={disabled || busy}
                                search={(t) => data.searchDomesticContacts(t)}
                                onSelect={onSelectContact}
                                createLabel="New customer"
                                onCreateNew={onCreateContact}
                            />
                        </Field>
                    </div>
                )}
                {currentStep === 2 && isCommercial && (
                    <div className={styles.section}>
                        <Field label="Customer" required>
                            <InlineLookup
                                placeholder="Look for a customer"
                                selected={values.serviceAccount}
                                disabled={disabled || busy}
                                search={(t) => data.searchServiceAccounts(t)}
                                onSelect={onSelectAccount}
                                createLabel="New customer"
                                onCreateNew={onCreateAccount}
                            />
                        </Field>
                    </div>
                )}

                {/* Step 3 — property / address */}
                {currentStep === 3 && (
                    <div className={styles.section}>
                        {showReadOnlyProperty ? (
                            <Field label="Work Order Address">
                                <div className={styles.addr}>
                                    {foundAddress ? formatAddress(foundAddress) : values.functionalLocation?.name}
                                </div>
                                <Button
                                    appearance="subtle"
                                    disabled={disabled || busy}
                                    onClick={() => {
                                        setShowAddressForm(false);
                                        setNeedAddress(true);
                                    }}
                                >
                                    Change property
                                </Button>
                            </Field>
                        ) : (
                            <div className={styles.section}>
                                {suggestions.length > 0 && (
                                    <Field label="Work Order Address">
                                        <div className={styles.suggestions}>
                                            {suggestions.map((s) => (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    className={styles.suggestion}
                                                    disabled={disabled || busy}
                                                    onClick={() => onSelectExistingFl(s)}
                                                >
                                                    <span>{s.name}</span>
                                                    {s.right && s.right.length > 0 && (
                                                        <span className={styles.suggestionMeta}>{s.right.join(" · ")}</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </Field>
                                )}
                                <Field label={suggestions.length > 0 ? "Or search for another address" : "Work Order Address"}>
                                    <InlineLookup
                                        placeholder={`Look for a ${propertyWord}`}
                                        selected={null}
                                        disabled={disabled || busy}
                                        search={searchFls}
                                        onSelect={onSelectExistingFl}
                                        onOpen={() => setSearched(true)}
                                    />
                                </Field>
                                {searched && !showAddressForm && (
                                    <Button
                                        appearance="primary"
                                        disabled={disabled || busy}
                                        onClick={() => {
                                            setDraft(blankAddress()); // start a brand-new address blank
                                            setShowAddressForm(true);
                                        }}
                                    >
                                        Can&apos;t find it? Add a new address
                                    </Button>
                                )}
                                {showAddressForm && (
                                    <>
                                        <Divider>new address</Divider>
                                        <AddressForm
                                            value={draft}
                                            disabled={disabled || busy}
                                            confirmLabel={isDomestic ? "Create address & location" : "Create location"}
                                            onChange={setDraft}
                                            onConfirm={isDomestic ? onConfirmDomesticAddress : onConfirmCommercialAddress}
                                        />
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {busy && (
                    <div className={styles.status}>
                        <Spinner size="tiny" /> <Text size={200}>{status}</Text>
                    </div>
                )}
                {error && (
                    <MessageBar intent="error">
                        <MessageBarBody>{error}</MessageBarBody>
                    </MessageBar>
                )}

                <Dialog open={confirmFl !== null} onOpenChange={(_, d) => !d.open && setConfirmFl(null)}>
                    <DialogSurface>
                        <DialogBody>
                            <DialogTitle>Location already linked</DialogTitle>
                            <DialogContent>
                                This functional location is already linked to another service account
                                {confirmFl && confirmFl.accounts.length > 0
                                    ? ` (${confirmFl.accounts.map((a) => a.name).filter(Boolean).join(", ")})`
                                    : ""}
                                . Do you want to also link it to this work order&apos;s service account?
                            </DialogContent>
                            <DialogActions>
                                <Button appearance="secondary" onClick={() => setConfirmFl(null)}>
                                    Cancel
                                </Button>
                                <Button appearance="primary" onClick={confirmLinkFl}>
                                    OK
                                </Button>
                            </DialogActions>
                        </DialogBody>
                    </DialogSurface>
                </Dialog>
            </div>
        </FluentProvider>
    );
};

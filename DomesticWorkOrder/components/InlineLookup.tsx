import * as React from "react";
import {
    Button,
    Divider,
    Input,
    Link,
    Popover,
    PopoverSurface,
    PopoverTrigger,
    Spinner,
    Text,
    makeStyles,
    mergeClasses,
    shorthands,
    tokens,
} from "@fluentui/react-components";
import { LookupOption, LookupValue } from "../schema";

const useStyles = makeStyles({
    field: {
        display: "flex",
        alignItems: "center",
        minHeight: "32px",
        ...shorthands.padding("0", tokens.spacingHorizontalXS, "0", tokens.spacingHorizontalSNudge),
        ...shorthands.borderRadius(tokens.borderRadiusMedium),
        ...shorthands.border("1px", "solid", tokens.colorNeutralStroke1),
        backgroundColor: tokens.colorNeutralBackground1,
        cursor: "pointer",
        ":hover": { ...shorthands.borderColor(tokens.colorNeutralStroke1Hover) },
    },
    disabled: { cursor: "not-allowed", backgroundColor: tokens.colorNeutralBackgroundDisabled, opacity: 0.7 },
    value: { flexGrow: 1, ...shorthands.overflow("hidden"), textOverflow: "ellipsis", whiteSpace: "nowrap" },
    placeholder: { flexGrow: 1, color: tokens.colorNeutralForeground4 },
    iconBtn: { minWidth: "24px", maxWidth: "24px", ...shorthands.padding("0") },
    icon: { width: "16px", height: "16px", display: "block" },
    surface: {
        ...shorthands.padding(tokens.spacingVerticalS),
        boxSizing: "border-box",
        backgroundColor: tokens.colorNeutralBackground1,
        color: tokens.colorNeutralForeground1,
        boxShadow: tokens.shadow16,
        ...shorthands.border("1px", "solid", tokens.colorTransparentStroke),
        ...shorthands.borderRadius(tokens.borderRadiusMedium),
    },
    list: { marginTop: tokens.spacingVerticalS, maxHeight: "260px", ...shorthands.overflow("auto") },
    item: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        columnGap: tokens.spacingHorizontalM,
        flexWrap: "wrap",
        width: "100%",
        textAlign: "left",
        ...shorthands.padding(tokens.spacingVerticalSNudge, tokens.spacingHorizontalS),
        ...shorthands.border("none"),
        ...shorthands.borderRadius(tokens.borderRadiusMedium),
        backgroundColor: "transparent",
        color: tokens.colorNeutralForeground1,
        cursor: "pointer",
        ":hover": { backgroundColor: tokens.colorNeutralBackground1Hover },
    },
    itemPrimary: { flexGrow: 1, minWidth: "120px" },
    itemRight: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        ...shorthands.gap(tokens.spacingVerticalXXS),
        color: tokens.colorNeutralForeground3,
        fontSize: tokens.fontSizeBase200,
    },
    createItem: { color: tokens.colorBrandForeground1, fontWeight: tokens.fontWeightSemibold },
    state: { ...shorthands.padding(tokens.spacingVerticalS), color: tokens.colorNeutralForeground3 },
});

const SearchIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M8.5 3a5.5 5.5 0 0 1 4.38 8.82l3.65 3.65a.75.75 0 0 1-1.06 1.06l-3.65-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
    </svg>
);
const ClearIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M4.4 4.4a.75.75 0 0 1 1.06 0L10 8.94l4.54-4.54a.75.75 0 1 1 1.06 1.06L11.06 10l4.54 4.54a.75.75 0 0 1-1.06 1.06L10 11.06 5.46 15.6a.75.75 0 0 1-1.06-1.06L8.94 10 4.4 5.46a.75.75 0 0 1 0-1.06Z" />
    </svg>
);

export interface InlineLookupProps {
    placeholder: string;
    selected: LookupValue | null;
    disabled?: boolean;
    search: (term: string) => Promise<LookupOption[]>;
    onSelect: (value: LookupValue | null) => void;
    createLabel?: string;
    onCreateNew?: () => void;
    onOpen?: () => void;
}

export const InlineLookup: React.FC<InlineLookupProps> = (props) => {
    const styles = useStyles();
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState("");
    const [options, setOptions] = React.useState<LookupOption[]>([]);
    const [loading, setLoading] = React.useState(false);
    const reqRef = React.useRef(0);

    const runSearch = React.useCallback(
        (term: string) => {
            const req = ++reqRef.current;
            setLoading(true);
            void (async () => {
                try {
                    const res = await props.search(term);
                    if (req === reqRef.current) setOptions(res);
                } catch {
                    if (req === reqRef.current) setOptions([]);
                } finally {
                    if (req === reqRef.current) setLoading(false);
                }
            })();
        },
        [props]
    );

    const onOpenChange = (next: boolean) => {
        setOpen(next);
        if (next) {
            props.onOpen?.();
            setQuery("");
            runSearch("");
        }
    };

    const choose = (o: LookupOption) => {
        props.onSelect({ id: o.id, name: o.name, entityType: o.entityType });
        setOpen(false);
    };

    const clear = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (!props.disabled) props.onSelect(null);
    };

    return (
        <Popover
            open={open}
            onOpenChange={(_, d) => onOpenChange(d.open)}
            positioning={{ position: "below", align: "start", matchTargetSize: "width" }}
            trapFocus
            inline
        >
            <PopoverTrigger disableButtonEnhancement>
                <div
                    className={mergeClasses(styles.field, props.disabled && styles.disabled)}
                    role="button"
                    tabIndex={props.disabled ? -1 : 0}
                >
                    {props.selected ? (
                        <Link className={styles.value} onClick={(e) => e.preventDefault()}>
                            {props.selected.name}
                        </Link>
                    ) : (
                        <span className={styles.placeholder}>{props.placeholder}</span>
                    )}
                    {props.selected && !props.disabled && (
                        <Button appearance="subtle" className={styles.iconBtn} aria-label="Clear" onClick={clear}>
                            <ClearIcon className={styles.icon} />
                        </Button>
                    )}
                    <Button appearance="subtle" className={styles.iconBtn} aria-label="Search" disabled={props.disabled}>
                        <SearchIcon className={styles.icon} />
                    </Button>
                </div>
            </PopoverTrigger>
            <PopoverSurface className={styles.surface}>
                <Input
                    autoFocus
                    placeholder="Type to search…"
                    value={query}
                    contentBefore={<SearchIcon className={styles.icon} />}
                    onChange={(_, d) => {
                        setQuery(d.value);
                        runSearch(d.value);
                    }}
                />
                <div className={styles.list}>
                    {loading ? (
                        <div className={styles.state}>
                            <Spinner size="extra-tiny" label="Searching…" />
                        </div>
                    ) : options.length === 0 ? (
                        <Text className={styles.state}>No matches</Text>
                    ) : (
                        options.map((o) => (
                            <button key={o.id} type="button" className={styles.item} onClick={() => choose(o)}>
                                <span className={styles.itemPrimary}>{o.name}</span>
                                {o.right && o.right.length > 0 && (
                                    <span className={styles.itemRight}>
                                        {o.right.map((r, i) => (
                                            <span key={i}>{r}</span>
                                        ))}
                                    </span>
                                )}
                            </button>
                        ))
                    )}
                    {props.onCreateNew && (
                        <>
                            <Divider />
                            <button
                                type="button"
                                className={mergeClasses(styles.item, styles.createItem)}
                                onClick={() => {
                                    setOpen(false);
                                    props.onCreateNew?.();
                                }}
                            >
                                {`+ ${props.createLabel ?? "New"}`}
                            </button>
                        </>
                    )}
                </div>
            </PopoverSurface>
        </Popover>
    );
};

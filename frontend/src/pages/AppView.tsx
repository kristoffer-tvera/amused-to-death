import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Divider,
    Link,
    TextField,
    Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import {
    getApp,
    getAppVersion,
    getBattleNetLoginUrl,
    listAppVersions,
    processApplication,
    UnauthorizedError,
    type ApplicationDetail,
    type ApplicationVersionSummary,
} from "../api/endpoints";
import { useAuth } from "../context/AuthContext";

// The application detail is a mixed-type object; the edit form is a flat map of
// string fields. This picks the editable text fields out of a detail into that
// form shape (missing values become empty strings).
function toForm(app: ApplicationDetail | null): Record<string, string> {
    return {
        name: app?.name ?? "",
        server: app?.server ?? "",
        btag: app?.btag ?? "",
        spec: app?.spec ?? "",
        ui: app?.ui ?? "",
        reason: app?.reason ?? "",
        history: app?.history ?? "",
        alts: app?.alts ?? "",
    };
}

export default function AppView() {
    const [, params] = useRoute("/app/:id");
    const id = params?.id;
    const searchParams = new URLSearchParams(window.location.search);
    const authToken = searchParams.get("auth") || "";
    // ?v= pins the view to a specific historical snapshot. A missing or
    // non-positive value means "show the latest state" (the default).
    const versionParam = Number(searchParams.get("v"));
    const versionNo =
        Number.isInteger(versionParam) && versionParam > 0 ? versionParam : null;
    const { isAdmin, isAuthenticated } = useAuth();

    const [versions, setVersions] = useState<ApplicationVersionSummary[]>([]);
    const [app, setApp] = useState<ApplicationDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!id) return;
        setLoading(true);

        // A pinned version is fetched from the reviewer-only snapshot endpoint
        // and normalized onto the ApplicationDetail shape the view renders. The
        // latest state comes from the regular endpoint. Fetching a version needs
        // reviewer auth; anonymous applicants only ever see the latest via ?auth=.
        const load = versionNo
            ? getAppVersion(Number(id), versionNo).then((v) =>
                  v
                      ? ({
                            id: Number(id),
                            name: v.name,
                            server: v.server,
                            btag: v.btag,
                            spec: v.spec,
                            ui: v.ui,
                            reason: v.reason,
                            history: v.history,
                            alts: v.alts,
                            added_date: v.version_date,
                            change_date: v.version_date,
                        } satisfies ApplicationDetail)
                      : null,
              )
            : getApp(Number(id), authToken || undefined);

        load
            .then((data) => {
                setApp(data);
                setForm(toForm(data));
                setLoading(false);
            })
            .catch((err) => {
                // 401: not logged in and no valid edit link -> send to login.
                if (err instanceof UnauthorizedError) {
                    window.location.href = getBattleNetLoginUrl();
                    return;
                }
                setApp(null);
                setLoading(false);
            });
    }, [id, authToken, versionNo]);

    // Version history chips are a reviewer feature: only fetched when logged in.
    useEffect(() => {
        if (!id || !isAuthenticated) {
            setVersions([]);
            return;
        }
        listAppVersions(Number(id))
            .then((v) => setVersions(Array.isArray(v) ? v : []))
            .catch(() => setVersions([]));
    }, [id, isAuthenticated, app?.change_date]);

    // Editing always targets the live application, so a pinned historical
    // version is never editable — you can only edit "latest".
    const canEdit = !versionNo && (isAdmin || (!!app && !!authToken));

    const handleSave = async () => {
        setSaving(true);
        await processApplication({
            id: String(id),
            auth: authToken,
            name: form.name || "",
            server: form.server || "",
            btag: form.btag || "",
            spec: form.spec || "",
            ui: form.ui || "",
            reason: form.reason || "",
            history: form.history || "",
            alts: form.alts || "",
            pepe: "meme",
            return: `/app/${id}`,
        });
        setSaving(false);
        setEditing(false);
        // Reload
        const data = await getApp(Number(id), authToken || undefined);
        setApp(data);
        setForm(toForm(data));
    };

    if (loading) {
        return (
            <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (!app) {
        return <Alert severity="error">Application not found.</Alert>;
    }

    const encodedName = encodeURIComponent(app.name?.toLowerCase() || "");
    const encodedRealm = encodeURIComponent(app.server?.toLowerCase() || "");

    if (editing && canEdit) {
        return (
            <Card sx={{ maxWidth: 700, mx: "auto", width: "100%" }}>
                <CardContent
                    sx={{ display: "flex", flexDirection: "column", gap: 2 }}
                >
                    <Typography variant="h5">Edit Application</Typography>
                    <TextField
                        label="Name"
                        value={form.name || ""}
                        onChange={(e) =>
                            setForm({ ...form, name: e.target.value })
                        }
                    />
                    <TextField
                        label="Server"
                        value={form.server || ""}
                        onChange={(e) =>
                            setForm({ ...form, server: e.target.value })
                        }
                    />
                    <TextField
                        label="Discord"
                        value={form.btag || ""}
                        onChange={(e) =>
                            setForm({ ...form, btag: e.target.value })
                        }
                    />
                    <TextField
                        label="Spec"
                        value={form.spec || ""}
                        onChange={(e) =>
                            setForm({ ...form, spec: e.target.value })
                        }
                    />
                    <TextField
                        label="UI Screenshot URL"
                        value={form.ui || ""}
                        onChange={(e) =>
                            setForm({ ...form, ui: e.target.value })
                        }
                    />
                    <TextField
                        label="Reason"
                        value={form.reason || ""}
                        onChange={(e) =>
                            setForm({ ...form, reason: e.target.value })
                        }
                        multiline
                        rows={4}
                    />
                    <TextField
                        label="History"
                        value={form.history || ""}
                        onChange={(e) =>
                            setForm({ ...form, history: e.target.value })
                        }
                        multiline
                        rows={4}
                    />
                    <TextField
                        label="Alts"
                        value={form.alts || ""}
                        onChange={(e) =>
                            setForm({ ...form, alts: e.target.value })
                        }
                        multiline
                        rows={3}
                    />
                    <Box sx={{ display: "flex", gap: 2 }}>
                        <Button
                            variant="contained"
                            onClick={handleSave}
                            disabled={saving}
                        >
                            {saving ? "Saving..." : "Save"}
                        </Button>
                        <Button onClick={() => setEditing(false)}>
                            Cancel
                        </Button>
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card sx={{ maxWidth: 700, mx: "auto", width: "100%" }}>
            <CardContent>
                {versions.length > 0 && (
                    <Box
                        sx={{
                            display: "flex",
                            gap: 1,
                            flexWrap: "wrap",
                            alignItems: "center",
                            mb: 2,
                        }}
                    >
                        <Typography variant="caption" color="text.secondary">
                            Versions:
                        </Typography>
                        <Chip
                            label="Latest"
                            size="small"
                            color={versionNo ? "default" : "primary"}
                            variant={versionNo ? "outlined" : "filled"}
                            component="a"
                            href={`/app/${id}`}
                            clickable
                        />
                        {versions.map((v) => {
                            const active = versionNo === v.version_no;
                            return (
                                <Chip
                                    key={v.version_no}
                                    label={`v${v.version_no}`}
                                    title={v.version_date}
                                    size="small"
                                    color={active ? "primary" : "default"}
                                    variant={active ? "filled" : "outlined"}
                                    component="a"
                                    href={`/app/${id}?v=${v.version_no}`}
                                    clickable
                                />
                            );
                        })}
                    </Box>
                )}
                {versionNo && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                        Viewing version {versionNo} (a historical snapshot). This
                        view is read-only.
                    </Alert>
                )}
                <Box
                    sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 2,
                    }}
                >
                    <Typography variant="h5">
                        {app.name} — {app.server}
                    </Typography>
                    {canEdit && (
                        <Button
                            variant="outlined"
                            size="small"
                            onClick={() => setEditing(true)}
                        >
                            Edit
                        </Button>
                    )}
                </Box>

                <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
                    <Link
                        href={`https://www.warcraftlogs.com/character/eu/${encodedRealm}/${encodedName}`}
                        target="_blank"
                        rel="noopener"
                    >
                        WarcraftLogs
                    </Link>
                    <Link
                        href={`https://raider.io/characters/eu/${encodedRealm}/${encodedName}`}
                        target="_blank"
                        rel="noopener"
                    >
                        Raider.io
                    </Link>
                    <Link
                        href={`https://worldofwarcraft.blizzard.com/en-gb/character/eu/${encodedRealm}/${encodedName}`}
                        target="_blank"
                        rel="noopener"
                    >
                        Armory
                    </Link>
                    <Link
                        href={`https://www.wowprogress.com/character/eu/${encodedRealm}/${encodedName}`}
                        target="_blank"
                        rel="noopener"
                    >
                        WoWProgress
                    </Link>
                </Box>

                <Divider sx={{ my: 2 }} />

                <InfoRow label="Discord" value={app.btag} />
                <InfoRow label="Spec" value={app.spec} />
                <InfoRow label="UI Screenshot" value={app.ui} isLink />
                <Divider sx={{ my: 2 }} />
                <InfoRow
                    label="Reason for applying"
                    value={app.reason}
                    multiline
                />
                <InfoRow label="Guild History" value={app.history} multiline />
                <InfoRow label="Alts" value={app.alts} multiline />

                {app.change_date && (
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ mt: 2, display: "block" }}
                    >
                        Last updated: {app.change_date}
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
}

function InfoRow({
    label,
    value,
    multiline,
    isLink,
}: {
    label: string;
    value?: string | null;
    multiline?: boolean;
    isLink?: boolean;
}) {
    if (!value) return null;
    return (
        <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
                {label}
            </Typography>
            {isLink ? (
                <Box>
                    <Link
                        href={value}
                        target="_blank"
                        rel="noopener"
                        sx={{ wordBreak: "break-all" }}
                    >
                        {value}
                    </Link>
                    {/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(value) && (
                        <Box
                            component="img"
                            src={value}
                            alt="UI"
                            sx={{
                                mt: 1,
                                maxWidth: "100%",
                                maxHeight: 300,
                                borderRadius: 1,
                            }}
                        />
                    )}
                </Box>
            ) : (
                <Typography
                    variant="body2"
                    sx={{ whiteSpace: multiline ? "pre-wrap" : "normal" }}
                >
                    {value}
                </Typography>
            )}
        </Box>
    );
}

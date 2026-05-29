import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, Navigate } from "react-router-dom";
import { normalizeText } from "../utils/normalizeText.js";
import "./ProjectsPage.css";
import "./Modal.css";
import Logout from "./Logout.jsx";

// Normalize labels for file-system safe zip names.
function sanitizeZipLabel(input) {
	const raw = String(input ?? "").trim();
	if (!raw) return "download";
	// remove characters that are problematic on Windows/macOS/Linux filesystems
	const cleaned = raw
		.replace(/[\\/:*?"<>|]/g, "-")
		.replace(/\s+/g, " ")
		.trim();
	return cleaned || "download";
}

// Extract normalized text for search/sort fields.
function getProjectFieldText(project, field) {
	switch (field) {
		case "name":
			return project?.attributes?.name ?? "";
		case "creator":
			return project?.relationships?.created_by?.data?.name ?? "";
		case "tags": {
			const tags = Array.isArray(project?.relationships?.tags?.data)
				? project.relationships.tags.data
				: [];
			return tags
				.map((tag) => tag?.name)
				.filter(Boolean)
				.join(", ");
		}
		case "createdAt":
			return project?.attributes?.created_at ?? "";
		default:
			return "";
	}
}

function getProjectCreatedAtTime(project) {
	const time = new Date(project?.attributes?.created_at ?? 0).getTime();
	return Number.isNaN(time) ? 0 : time;
}

// Sort projects by selected column and direction.
function sortProjects(projects, sortKey, sortDir) {
	if (!sortKey) return projects;
	//dir is 1 for ascending, -1 for descending
	const dir = sortDir === "desc" ? -1 : 1;

	return [...projects].sort((a, b) => {
		//sort alphabetically by name
		if (sortKey === "name") {
			const av = getProjectFieldText(a, "name");
			const bv = getProjectFieldText(b, "name");
			return av.localeCompare(bv, undefined, { sensitivity: "base" }) * dir;
		}
		//sort alphabetically by creator
		if (sortKey === "creator") {
			const av = getProjectFieldText(a, "creator");
			const bv = getProjectFieldText(b, "creator");
			return av.localeCompare(bv, undefined, { sensitivity: "base" }) * dir;
		}

		if (sortKey === "tags") {
			const av = getProjectFieldText(a, "tags");
			const bv = getProjectFieldText(b, "tags");
			return av.localeCompare(bv, undefined, { sensitivity: "base" }) * dir;
		}

		//sort by created date
		const at = getProjectCreatedAtTime(a);
		const bt = getProjectCreatedAtTime(b);
		return (at - bt) * dir;
	});
}

function formatIsoDate(isoString) {
	if (!isoString) return "";
	const date = new Date(isoString);
	if (Number.isNaN(date.getTime())) return "";
	return new Intl.DateTimeFormat("en-GB", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	}).format(date);
}

function formatCreatorName(createdByData) {
	const creatorName = createdByData?.name?.trim();
	return creatorName || "Unknown creator";
}

// Top-level page that fetches project data and gates auth.
function ProjectsPage({ token, setTokenAndResetProjects, listOfProjects, setListOfProjects }) {
	useEffect(() => {
		if (!token) return;
		let ignore = false;
		(async () => {
			try {
				const response = await axios.post("/api/v1/projects/", null, {
					headers: { Authorization: token },
				});
				if (ignore) return;
				const { data } = response.data;
				setListOfProjects(Array.isArray(data) ? data : []);
			} catch (error) {
				if (ignore) return;
				console.log(error);
			}
		})();

		//cleanup function in-case the component unmounts before the async function finishes
		return () => {
			ignore = true;
		};
	}, [token, setListOfProjects]);


	if (!token) {
			return <Navigate to="/login" replace />;
	}

	return (
		<section className="projects-page">
			<Logout setTokenAndResetProjects={setTokenAndResetProjects}></Logout>
			{listOfProjects.length > 0 && (
				<DisplayAllProjects listOfProjects={listOfProjects} token={token} />
			)}
		</section>
	);
}

// Modal to choose between zip or sequential downloads.
function DownloadOptionsModal({ projects, token, onClose }) {
	const [downloadMode, setDownloadMode] = useState("zip"); // 'zip' | 'sequential'
	const [isDownloading, setIsDownloading] = useState(false);
	const [error, setError] = useState(null);

	const total = Array.isArray(projects) ? projects.length : 0;

	const handleDownload = async () => {
		if (!total || isDownloading) return;
		setIsDownloading(true);
		setError(null);

		try {
			let downloadDir = null;
			if (downloadMode === "sequential") {
				if (!window?.electronAPI?.selectDownloadDir) {
					setError("Sequential download is only available in the desktop app");
					return;
				}
				downloadDir = await window.electronAPI.selectDownloadDir();
				if (!downloadDir) {
					setError("No download directory selected");
					return;
				}
			}

			const usedNames = new Set();
			for (const project of projects) {
				const base = sanitizeZipLabel(project?.attributes?.name ?? `project_${project?.id}`);
				const uniqueLabel = usedNames.has(base) ? `${base}_${project.id}` : base;
				usedNames.add(uniqueLabel);

				if (downloadMode === "zip") {
					const response = await fetch(`/api/v1/projects/${project.id}/download`, {
						method: "POST",
						headers: {
							Authorization: token,
							"Content-Type": "application/json",
						},
						body: JSON.stringify({ projectName: uniqueLabel }),
					});

					if (!response.ok) {
						throw new Error(`Download failed: ${response.statusText}`);
					}

					const blob = await response.blob();
					const a = document.createElement("a");
					a.href = URL.createObjectURL(blob);
					a.download = `${uniqueLabel}.zip`;
					a.click();
					URL.revokeObjectURL(a.href);
					a.remove();
				} else {
					// Sequential download of individual files (not zipped)
					const headers = { Authorization: token };
					const [versionsResponse, extraFilesResponse] = await Promise.all([
						axios.post(`/api/v1/versions/${project.id}`, null, { headers }),
						axios.post(`/api/v1/attachments/${project.id}/crossreference`, null, { headers }),
					]);

					const versions = versionsResponse?.data?.data ?? [];
					const missingFiles = extraFilesResponse?.data?.missingFiles ?? [];
					const files = [];

					for (const file of versions) {
						if (!file?.url) continue;
						files.push({ url: file.url, filename: file.filename ?? file.name ?? "download" });
					}
					for (const file of missingFiles) {
						if (!file?.url) continue;
						files.push({ url: file.url, filename: file.filename ?? file.name ?? "download" });
					}

					const result = await window.electronAPI.downloadFiles(files, downloadDir, token);
					const failed = result?.results?.filter((r) => !r.success) ?? [];
					if (failed.length) {
						setError(`Failed to download ${failed.length} file(s)`);
					}
				}

				await new Promise((resolve) => setTimeout(resolve, 250));
			}

			onClose();
		} catch (err) {
			console.error(err);
			setError("Download failed");
		} finally {
			setIsDownloading(false);
		}
	};

	return (
		<div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Download Options">
			<div className="modal download-options-modal">
				<h2 className="download-options-title">Download Options</h2>
				<div className="download-options-body">
					<p className="download-options-subtitle">Choose a download method:</p>
					<div className="download-options-radio-row">
						<label className="download-options-radio">
							<input
								type="radio"
								name="downloadMode"
								value="zip"
								checked={downloadMode === "zip"}
								onChange={() => setDownloadMode("zip")}
								disabled={isDownloading}
							/>
							<span>Structured .ZIP download</span>
						</label>
						<label className="download-options-radio">
							<input
								type="radio"
								name="downloadMode"
								value="sequential"
								checked={downloadMode === "sequential"}
								onChange={() => setDownloadMode("sequential")}
								disabled={isDownloading}
							/>
							<span>Sequential file downloads</span>
						</label>
					</div>
					{error && <p className="modal-error">{error}</p>}
				</div>

				<div className="modal-actions download-options-actions">
					<button className="modal-cancel" onClick={onClose} disabled={isDownloading}>
						Cancel
					</button>
					<button onClick={handleDownload} disabled={isDownloading || total === 0}>
						{isDownloading ? "Downloading..." : "Download Project"}
					</button>
				</div>
			</div>
		</div>
	);
}

// Project list/thumbnail view with filtering, sorting, and selection.
function DisplayAllProjects({ listOfProjects, token }) {
	const [selectedProjectKeys, setSelectedProjectKeys] = useState(() => new Set());
	const [searchText, setSearchText] = useState("");
	const [searchFields, setSearchFields] = useState(() => new Set(["name", "creator", "createdAt", "tags"]));
	const [sortKey, setSortKey] = useState(null); // 'name' | 'creator' | 'createdAt'
	const [sortDir, setSortDir] = useState("asc"); // 'asc' | 'desc'

	const [view, setView] = useState("list");
	const [downloadOptionsOpen, setDownloadOptionsOpen] = useState(false);

	const toggleSort = (key) => {
		//if same column is clicked, flip sort direction
		if (sortKey === key) {
			setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
			return;
		}
		//if different column is clicked, sort new column ascending by default
		setSortKey(key);
		setSortDir("asc");
	};

	const sortArrow = (key) => {
		if (sortKey !== key) return "⇅";
		return sortDir === "asc" ? "▲" : "▼";
	};

	//only changes if the searchField or searchText changes
	const filteredProjects = useMemo(() => {
		const term = normalizeText(searchText).trim();
		if (!term) return listOfProjects;

		const fieldsToSearch = searchFields.size
			? Array.from(searchFields)
			: ["name", "creator", "createdAt", "tags"];
	
		//run filter for each project, if callback returns true, keep project in filteredProjects, return array
		return listOfProjects.filter((project) => {
			return fieldsToSearch.some((field) =>
				normalizeText(getProjectFieldText(project, field)).includes(term),
			);
		});
	}, [listOfProjects, searchFields, searchText]);

	const selectedProjects = filteredProjects.filter((project) =>
		selectedProjectKeys.has(String(project.id)),
	);

	//re-computed when DisplayAllProjects re-renders
	const projectsToRender = sortProjects(filteredProjects, sortKey, sortDir);

	const selectedProjectCount = selectedProjects.length;
	const canDownload = selectedProjectCount > 0;

	const handleSelectAllToggle = (checked) => {
		setSelectedProjectKeys((prev) => {
			const next = new Set(prev);
			const idsOnScreen = projectsToRender.map((p) => String(p.id));
			if (checked) {
				for (const id of idsOnScreen) next.add(id);
			} else {
				for (const id of idsOnScreen) next.delete(id);
			}
			return next;
		});
	};

	const allOnScreenSelected =
		projectsToRender.length > 0 &&
		projectsToRender.every((p) => selectedProjectKeys.has(String(p.id)));

	return (
		<>
			<div className="projects-header">
				<h1 className="projects-title">LISTED PROJECTS</h1>
				<div className="projects-header-actions">
					<button
						type="button"
						className="projects-primary-btn"
						disabled={!canDownload}
						onClick={() => setDownloadOptionsOpen(true)}
					>
						Download Project
					</button>
				</div>
			</div>

			<div className="projects-controls">
				<div className="projects-search">
					<label className="projects-search-label" htmlFor="project-search">
						Filter Search
					</label>
					<div className="projects-search-inputwrap">
						<input
							id="project-search"
							type="search"
							value={searchText}
							onChange={(e) => setSearchText(e.target.value)}
							placeholder=""
							aria-label="Filter search"
						/>
						<span className="projects-search-icon" aria-hidden="true">⌕</span>
					</div>
				</div>

				<div className="projects-field-filters" aria-label="Filter fields">
					{[
						{ key: "name", label: "Project Name" },
						{ key: "creator", label: "Project Creator" },
						{ key: "createdAt", label: "Date Created" },
						{ key: "tags", label: "Tags" },
					].map(({ key, label }) => (
						<label key={key} className="projects-field-filter">
							<input
								type="checkbox"
								checked={searchFields.has(key)}
								onChange={(e) => {
									setSearchFields((prev) => {
										const next = new Set(prev);
										if (e.target.checked) next.add(key);
										else next.delete(key);
										return next;
									});
								}}
								aria-label={`Filter by ${label}`}
							/>
							<span>{label}</span>
						</label>
					))}
				</div>
			</div>

			<div className="projects-table-toolbar">
				<label className="projects-selectall">
					<input
						type="checkbox"
						checked={allOnScreenSelected}
						onChange={(e) => handleSelectAllToggle(e.target.checked)}
						aria-label="Select all projects"
					/>
					<span>Select All</span>
				</label>
				<div className="projects-selected-count">{selectedProjectCount} selected</div>
				<div className="projects-view-toggle" aria-label="View mode">
					<button
						type="button"
						className={view === "list" ? "projects-view-btn active" : "projects-view-btn"}
						onClick={() => setView("list")}
						title="Project List View"
					>
						☰
					</button>
					<button
						type="button"
						className={view === "thumbnail" ? "projects-view-btn active" : "projects-view-btn"}
						onClick={() => setView("thumbnail")}
						title="Project Thumbnail View"
					>
						⊞
					</button>
				</div>
			</div>

			{view === "list" && (
				<div className="projects-table-wrap">
					<table className="projects-table">
						<thead>
							<tr>
								<th scope="col" className="projects-col-select"></th>
								<th scope="col" className="projects-col-name">
									<button
										type="button"
										className={sortKey === "name" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("name")}
									>
										Project Name <span className="sort-icon" aria-hidden="true">{sortArrow("name")}</span>
									</button>
								</th>
								<th scope="col" className="projects-col-creator">
									<button
										type="button"
										className={sortKey === "creator" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("creator")}
									>
										Project Creator <span className="sort-icon" aria-hidden="true">{sortArrow("creator")}</span>
									</button>
								</th>
								<th scope="col" className="projects-col-date">
									<button
										type="button"
										className={sortKey === "createdAt" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("createdAt")}
									>
										Date Created <span className="sort-icon" aria-hidden="true">{sortArrow("createdAt")}</span>
									</button>
								</th>
								<th scope="col" className="projects-col-tags">
									<button
										type="button"
										className={sortKey === "tags" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("tags")}
									>
										Tags <span className="sort-icon" aria-hidden="true">{sortArrow("tags")}</span>
									</button>
								</th>
							</tr>
						</thead>
						<tbody>
							{projectsToRender.map((project) => (
								<tr key={project.id} className={selectedProjectKeys.has(String(project.id)) ? "is-selected" : ""}>
									<td className="projects-col-select">
										<input
											type="checkbox"
											checked={selectedProjectKeys.has(String(project.id))}
											onChange={(e) => {
												setSelectedProjectKeys((prev) => {
													const next = new Set(prev);
													const rowKey = String(project.id);
													if (e.target.checked) next.add(rowKey);
													else next.delete(rowKey);
													return next;
												});
										}}
										aria-label={`Select ${project?.attributes?.name ?? `project ${project?.id}`}`}
										/>
									</td>
									<td className="projects-col-name">
										<Link to={`/projects/${project.id}`}>
											{project?.attributes?.name}
										</Link>
									</td>
									<td className="projects-col-creator">
										{formatCreatorName(project?.relationships?.created_by?.data)}
									</td>
									<td className="projects-col-date">{formatIsoDate(project?.attributes?.created_at)}</td>
									<td className="projects-col-tags">{getProjectFieldText(project, "tags") || "No tags"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{view === "thumbnail" && (
				<div className="thumbnail-grid projects-thumbnail-grid">
					{projectsToRender.map((project) => {
						const checked = selectedProjectKeys.has(String(project.id));
						return (
							<div
								key={project.id}
								className={checked ? "thumbnail-card thumbnail-card--selected" : "thumbnail-card"}
							>
								<input
									className="thumbnail-checkbox"
									type="checkbox"
									checked={checked}
									onChange={(e) => {
										setSelectedProjectKeys((prev) => {
											const next = new Set(prev);
											const rowKey = String(project.id);
											if (e.target.checked) next.add(rowKey);
											else next.delete(rowKey);
											return next;
										});
									}}
									aria-label={`Select ${project?.attributes?.name ?? `project ${project?.id}`}`}
								/>
								<Link to={`/projects/${project.id}`} className="projects-thumb-link">
									{project?.attributes?.image ? (
										<img
											src={project?.attributes?.image}
											alt={project?.attributes?.name}
											className="thumbnail-img"
										/>
									) : (
										<div className="thumbnail-placeholder projects-thumb-placeholder">Project Thumbnail</div>
									)}
								</Link>
								<div className="thumbnail-info projects-thumb-info">
									<div className="projects-thumb-name">{project?.attributes?.name}</div>
									<div className="projects-thumb-creator">
										{formatCreatorName(project?.relationships?.created_by?.data)}
									</div>
									<div className="projects-thumb-date">{formatIsoDate(project?.attributes?.created_at)}</div>
									<div className="projects-thumb-tags">Tags: {getProjectFieldText(project, "tags") || "No tags"}</div>
								</div>
							</div>
						);
					})}
				</div>
			)}

			{downloadOptionsOpen && (
				<DownloadOptionsModal
					projects={selectedProjects}
					token={token}
					onClose={() => setDownloadOptionsOpen(false)}
				/>
			)}
		</>
	);
}

export default ProjectsPage;

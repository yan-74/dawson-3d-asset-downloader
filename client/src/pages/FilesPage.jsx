import { useEffect, useMemo, useState } from "react";
import { useParams, Link, Navigate } from "react-router-dom";
import axios from "axios";
import { normalizeText } from "../utils/normalizeText.js";
import Logout from "./Logout.jsx";
import "./FilesPage.css";
import "./Modal.css";

// Map file metadata to searchable/sortable text fields.
function getFileFieldText(file, field) {
	switch (field) {
		case "filename":
			return file?.name ?? file?.filename ?? "";
		case "creator":
			return file?.student ?? "";
		case "playlist":
			return Array.isArray(file?.playlists) ? file.playlists.join(", ") : "";
		case "tags":
			return Array.isArray(file?.tags) ? file.tags.join(", ") : "";
		case "type":
			return getFileExtension(file?.filename ?? file?.name);
		default:
			return "";
	}
}

// Sort files by the selected column and direction.
function sortFiles(files, sortKey, sortDir) {
	if (!sortKey) return files;
	//dir is 1 for ascending, -1 for descending
	const dir = sortDir === "desc" ? -1 : 1;

	return [...files].sort((a, b) => {
		const sortField =
			sortKey === "name"
				? "filename"
				: sortKey === "creator"
					? "creator"
					: sortKey === "type"
						? "type"
						: sortKey === "tags"
							? "tags"
							: "playlist";
		const av = getFileFieldText(a, sortField);
		const bv = getFileFieldText(b, sortField);

		//sort alphabetically by filename, creator, or playlist depending on sortKey
		return av
			.localeCompare(bv, undefined, { sensitivity: "base" })
			* dir;
	});
}

// Page that fetches project files and guards access with auth.
function FilesPage({ token, setTokenAndResetProjects }) {
    const { projectId } = useParams();
    const [listOfFiles, setListOfFiles] = useState([]);
    const [listOfExtraFiles, setListOfExtraFiles] = useState([]);

	useEffect(() => {
		//redirect to login page to get token if not have it
		if (!token || !projectId)  return;
		let ignore = false;

		(async () => {
			try {
				const [versionsResponse, extraFilesResponse] = await Promise.all([
					axios.post(`/api/v1/versions/${projectId}`, null, {
						headers: { Authorization: token },
					}),
					axios.post(`/api/v1/attachments/${projectId}/crossreference`, null, {
						headers: { Authorization: token },
					}),
				]);
				if (ignore) return;

				const versions = versionsResponse?.data?.data;
				setListOfFiles(Array.isArray(versions) ? versions : []);

				const missingFiles = extraFilesResponse?.data?.missingFiles ?? [];
				setListOfExtraFiles(Array.isArray(missingFiles) ? missingFiles : []);
			} catch (error) {
				if (ignore) return;
				console.log(error);
			}
		})();

		return () => {
			ignore = true;
		};
	}, [token, projectId]);

	if (!token) {
			return <Navigate to="/login" replace />;
	}

	return (
			<section className="assets-page">
				<Logout setTokenAndResetProjects={setTokenAndResetProjects} />
				<DisplayAllFiles
					key={projectId}
					token={token}
					listOfFiles={listOfFiles}
					listOfExtraFiles={listOfExtraFiles}
				/>
			</section>
	);
}

// Build a proxy download URL for direct file download.
function buildDownloadHref(file) {
	const url = file?.url;
	if (!url) return null;

	const filename = getDownloadFilename(file);
	const params = new URLSearchParams({ url, filename });
	return `/api/v1/attachments/download?${params.toString()}`;
}

function getDownloadFilename(file) {
	return file?.filename ?? file?.name ?? "download";
}

function formatCreatorName(creatorName) {
	const name = typeof creatorName === "string" ? creatorName.trim() : "";
	return name || "Unknown creator";
}

function getFileExtension(filename) {
	if (!filename) return "N/A";
	const clean = String(filename).split("?")[0].split("#")[0];
	const lastDotIndex = clean.lastIndexOf(".");
	if (lastDotIndex <= 0 || lastDotIndex === clean.length - 1) return "N/A";
	return clean.slice(lastDotIndex + 1).toLowerCase();
}

// Merge ShotGrid versions with extra attachments, de-duplicated by id.
function mergeFiles(listOfFiles, listOfExtraFiles) {
	const files = Array.isArray(listOfFiles) ? listOfFiles : [];
	const extraFiles = Array.isArray(listOfExtraFiles) ? listOfExtraFiles : [];

	const merged = [];
	const seenIds = new Set();

	for (const file of [...files, ...extraFiles]) {
		const id = file?.id;
		if (id != null) {
			if (seenIds.has(id)) continue;
			seenIds.add(id);
		}
		merged.push(file);
	}

	return merged;
}

// Download modal combines zip and sequential download options.

function DownloadFiles({ selectedFiles, token, onClose}){
	//set in input field by user
	const [zipName, setZipName] = useState("");
	const [isDownloading, setIsDownloading] = useState(false);
	const [error, setError] = useState(null);
	
	const handleZipDownload = async () => {
		const name = zipName.trim() || "project-assets";
		setIsDownloading(true);
		setError(null);
		try{
			//map selected files into format for project downloads endpoint
			const files = selectedFiles.map(file => ({
				url: file.url,
				filename: file.filename ?? file.name ?? "untitled"
			}));
			
			const response = await fetch("/api/v1/attachments/download/zip", {
				method: "POST",
				headers: {
					Authorization: token,
					"Content-Type": "application/json"
				},
				body: JSON.stringify({ files, zipName: name })
			});

			if (!response.ok) throw new Error(`Download failed: ${response.statusText}`);

			const blob = await response.blob();
			const a = document.createElement("a");
			//create temporary object URL from blob that a tag points to
			a.href = URL.createObjectURL(blob);
			a.download = `${name}.zip`;
			//simulate click to trigger download
			a.click();
			URL.revokeObjectURL(a.href);
			a.remove();
			onClose();
		} catch (error){
			setError("Zip download failed");
			console.error("Zip download failed", error);
		} finally {
			setIsDownloading(false);
		}
	};

	const handleSequentialDownload = async () => {
		setIsDownloading(true);
		setError(null);
		try{
			if (!window?.electronAPI?.selectDownloadDir) {
				setError("Sequential download is only available in the desktop app");
				return;
			}
			// prompt user to pick a destination folder via native OS dialog
			const downloadDir = await window.electronAPI.selectDownloadDir();
			if (!downloadDir) {
				setError("No download directory selected");
				return;
			}
			//map selected files into format for batch download endpoint
			const files = selectedFiles.map(file => ({
				url: file.url,
				filename: file.filename ?? file.name ?? "untitled"
			}));

			// send files + destination to main process, which forwards to Express
			// Express fetches from S3 and writes directly to disk — no browser popups
			const result = await window.electronAPI.downloadFiles(files, downloadDir, token);
			
			const failed = result.results.filter(r => !r.success);
			if (failed.length) {
				setError(`Failed to download ${failed.length} file(s)`);
			} else {
				onClose();
			}
		} catch (error) {
			setError("Sequential download failed");
			console.error("Sequential download failed", error);
		} finally {
			setIsDownloading(false);
		}
	};

	return(
		<div className="modal-overlay">
			<div className="modal files-download-modal">
				<h2>Download Options</h2>
				<p>{selectedFiles.length} file{selectedFiles.length !== 1 ? "s" : ""} selected</p>

				<hr />

				<section className="modal-section">
					<h3>Download individually</h3>
					<p>Files will be downloaded one by one to your default downloads folder.</p>
					<button onClick={handleSequentialDownload} disabled={isDownloading}>
						Download Files Individually
					</button>
				</section>

				<hr />

				<section className="modal-section">
					<h3>Download as Zip</h3>
					<p>All files will be combined into a single zip file for download.</p>
					<label htmlFor="zip-name">Zip folder name:</label>
					<input
						type="text"
						id="zip-name"
						value={zipName}
						onChange={(e) => setZipName(e.target.value)}
						placeholder="eg. project-assets"
					/>
					{error && <p className="modal-error">{error}</p>}
					<button onClick={handleZipDownload} disabled={isDownloading}>
						{isDownloading ? "Downloading..." : "Download as ZIP"}
					</button>
				</section>
				
				<hr />

				<button className="modal-cancel" onClick={onClose} disabled={isDownloading}>
					Cancel
				</button>
			</div>
		</div>
	);
}

// File list/thumbnail view with filtering, sorting, and selection.
function DisplayAllFiles({ listOfFiles, token, listOfExtraFiles }) {
	//Add use memo to avoid recomputing the combined list on every render, only when the inputs change
	const combinedFiles = useMemo(
		() => mergeFiles(listOfFiles, listOfExtraFiles),
		[listOfFiles, listOfExtraFiles]
	);
	const [searchText, setSearchText] = useState("");
	const [searchFields, setSearchFields] = useState(
		() => new Set(["filename", "creator", "type", "playlist", "tags"])
	);
	const [sortKey, setSortKey] = useState(null); // 'name' | 'creator' | 'type' | 'playlist' | 'tags'
	const [sortDir, setSortDir] = useState("asc"); // 'asc' | 'desc'

	//stores which rows are checked using a set
	const [selectedRowKeys, setSelectedRowKeys] = useState(() => new Set());
	const [showDownloadModal, setShowDownloadModal] = useState(false);
	const [view, setView] = useState("list");

	//only changes if the searchField or searchText changes
	const filteredFiles = useMemo(() => {
		const term = normalizeText(searchText).trim();
		if (!term) return combinedFiles;

		const fieldsToSearch = searchFields.size
			? Array.from(searchFields)
			: ["filename", "creator", "type", "playlist", "tags"];

		//run filter for each file, if callback returns true, keep file in filteredFiles, return array
		return combinedFiles.filter((file) => {
			return fieldsToSearch.some((field) =>
				normalizeText(getFileFieldText(file, field)).includes(term)
			);
		});
	}, [combinedFiles, searchFields, searchText]);

	const selectedFiles = filteredFiles.filter((f) =>
		selectedRowKeys.has(String(f.id))
	);
	const selectedFilesCount = selectedFiles.length;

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

	const filesToRender = sortFiles(filteredFiles, sortKey, sortDir);
	const visibleRowKeys = filesToRender.map((file) => String(file.id));

	const allSelected =
		visibleRowKeys.length > 0 &&
		visibleRowKeys.every((key) => selectedRowKeys.has(key));

	const handleSelectAllToggle = (checked) => {
		setSelectedRowKeys((prev) => {
			const next = new Set(prev);
			if (checked) {
				for (const key of visibleRowKeys) next.add(key);
			} else {
				for (const key of visibleRowKeys) next.delete(key);
			}
			return next;
		});
	};

	const fileRowList = filesToRender.map((file) => {
		const rowKey = String(file.id)				
		const isSelected = selectedRowKeys.has(rowKey);
		const tagText = getFileFieldText(file, "tags").trim();
		const playlistText = getFileFieldText(file, "playlist").trim();
		const fileName = getDownloadFilename(file);

		return (
			<tr key={rowKey} className={isSelected ? "is-selected" : ""}>
				<td className="assets-col-select">
					<input
						type="checkbox"
						checked={isSelected}
						onChange={(e) => {
							setSelectedRowKeys((prev) => {
								//clones previous set, then add or remove current row based on whether checkbox is being checked or unchecked
								const next = new Set(prev);
								if (e.target.checked) next.add(rowKey);
								else next.delete(rowKey);
								return next;
							});
						}}
						aria-label={`Select ${file?.name ?? file?.filename ?? "file"}`}
					/>
				</td>
				<td className="assets-col-name">
					{(() => {
						const href = buildDownloadHref(file);
						if (!href) return fileName;
						return <a href={href}>{fileName}</a>;
					})()}
				</td>
				<td className="assets-col-creator">{formatCreatorName(file?.student)}</td>
				<td className="assets-col-type">.{getFileExtension(file?.filename ?? file?.name)}</td>
				<td className="assets-col-playlist">{playlistText || "No playlists"}</td>
				<td className="assets-col-tags">{tagText || "No tags"}</td>
			</tr>
		);
	});

	return (
		<>
			<div className="assets-header">
				<h1 className="assets-title">PROJECT ASSETS</h1>
				<Link className="assets-back-link" to="/">Back to Projects</Link>
				<button
					type="button"
					className="assets-primary-btn"
					onClick={() => setShowDownloadModal(true)}
					disabled={selectedFilesCount === 0}
				>
					Download Assets
				</button>
			</div>

			<div className="assets-controls">
				<div className="assets-search">
					<label className="assets-search-label" htmlFor="asset-search">
						Filter Search
					</label>
					<div className="assets-search-inputwrap">
						<input
							id="asset-search"
							type="search"
							value={searchText}
							onChange={(e) => setSearchText(e.target.value)}
							aria-label="Filter search"
						/>
						<span className="assets-search-icon" aria-hidden="true">⌕</span>
					</div>
				</div>

				<div className="assets-field-filters" aria-label="Filter fields">
					{[
						{ key: "filename", label: "Asset Name" },
						{ key: "creator", label: "Asset Creator" },
						{ key: "type", label: "File Type" },
						{ key: "playlist", label: "Playlist" },
						{ key: "tags", label: "Tags" },
					].map(({ key, label }) => (
						<label key={key} className="assets-field-filter">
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

			<div className="assets-table-toolbar">
				<label className="assets-selectall">
					<input
						type="checkbox"
						checked={allSelected}
						onChange={(e) => handleSelectAllToggle(e.target.checked)}
						aria-label="Select all assets"
					/>
					<span>Select All</span>
				</label>
				<div className="assets-selected-count">{selectedFilesCount} selected</div>
				<div className="assets-view-toggle" aria-label="View mode">
					<button
						type="button"
						className={view === "list" ? "assets-view-btn active" : "assets-view-btn"}
						onClick={() => setView("list")}
						title="Asset View"
					>
						☰
					</button>
					<button
						type="button"
						className={view === "thumbnail" ? "assets-view-btn active" : "assets-view-btn"}
						onClick={() => setView("thumbnail")}
						title="Thumbnail view"
					>
						⊞
					</button>
				</div>
			</div>

			{view === "list" && (
				<div className="assets-table-wrap">
					<table className="assets-table">
						<thead>
							<tr>
								<th scope="col" className="assets-col-select"></th>
								<th scope="col" className="assets-col-name">
									<button
										type="button"
										className={sortKey === "name" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("name")}
									>
										Asset Name <span className="sort-icon" aria-hidden="true">{sortArrow("name")}</span>
									</button>
								</th>
								<th scope="col" className="assets-col-creator">
									<button
										type="button"
										className={sortKey === "creator" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("creator")}
									>
										Asset Creator <span className="sort-icon" aria-hidden="true">{sortArrow("creator")}</span>
									</button>
								</th>
								<th scope="col" className="assets-col-type">
									<button
										type="button"
										className={sortKey === "type" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("type")}
									>
										File Type <span className="sort-icon" aria-hidden="true">{sortArrow("type")}</span>
									</button>
								</th>
								<th scope="col" className="assets-col-playlist">
									<button
										type="button"
										className={sortKey === "playlist" ? "sort-btn sort-btn--active" : "sort-btn"}
										onClick={() => toggleSort("playlist")}
									>
										Playlist <span className="sort-icon" aria-hidden="true">{sortArrow("playlist")}</span>
									</button>
								</th>
								<th scope="col" className="assets-col-tags">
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
						<tbody>{fileRowList}</tbody>
					</table>
				</div>
			)}

			{view === "thumbnail" && (
				<div className="thumbnail-grid assets-thumbnail-grid">
					{filesToRender.map((file) => {
						const rowKey = String(file.id);
						const isSelected = selectedRowKeys.has(rowKey);
						const fileName = getDownloadFilename(file);
						const href = buildDownloadHref(file);

						return (
							<div
								key={rowKey}
								className={isSelected ? "thumbnail-card thumbnail-card--selected" : "thumbnail-card"}
							>
								<input
									className="thumbnail-checkbox"
									type="checkbox"
									checked={isSelected}
									onChange={(e) => {
										setSelectedRowKeys((prev) => {
											const next = new Set(prev);
											if (e.target.checked) next.add(rowKey);
											else next.delete(rowKey);
											return next;
										});
									}}
									aria-label={`Select ${fileName}`}
								/>
								{file?.image ? (
									<a className="assets-thumb-link" href={href ?? "#"} onClick={(e) => !href && e.preventDefault()}>
										<img src={file.image} alt={fileName} className="thumbnail-img" />
									</a>
								) : (
									<div className="thumbnail-placeholder assets-thumb-placeholder">Asset Thumbnail</div>
								)}
								<div className="thumbnail-info assets-thumb-info">
									<div className="assets-thumb-name">{fileName}</div>
									<div className="assets-thumb-creator">{formatCreatorName(file?.student)}</div>
									<div className="assets-thumb-type">File Type: .{getFileExtension(file?.filename ?? file?.name)}</div>
									<div className="assets-thumb-tags">Tags: {getFileFieldText(file, "tags").trim() || "No tags"}</div>
								</div>
							</div>
						);
					})}
				</div>
			)}

			{showDownloadModal && (
				<DownloadFiles
					selectedFiles={selectedFiles}
					token={token}
					onClose={() => setShowDownloadModal(false)}
				/>
			)}
		</>
	);
}

export default FilesPage;
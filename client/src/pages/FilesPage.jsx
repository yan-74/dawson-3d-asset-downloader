import { useEffect, useMemo, useState } from "react";
import { useParams, Link, Navigate } from "react-router-dom";
import axios from "axios";
import { normalizeText } from "../utils/normalizeText.js";
import "./FilesPage.css";
import "./Modal.css";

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

function sortFiles(files, sortKey, sortDir) {
	if (!sortKey) return files;
	//dir is 1 for ascending, -1 for descending
	const dir = sortDir === "desc" ? -1 : 1;

	return [...files].sort((a, b) => {
		const sortField =
			sortKey === "name" ? "filename" : sortKey === "creator" ? "creator" : "playlist";
		const av = getFileFieldText(a, sortField);
		const bv = getFileFieldText(b, sortField);

		//sort alphabetically by filename, creator, or playlist depending on sortKey
		return av
			.localeCompare(bv, undefined, { sensitivity: "base" })
			* dir;
	});
}

function FilesPage({ token }) {
    const { projectId } = useParams();
    const [listOfFiles, setListOfFiles] = useState([]);
    const [listOfExtraFiles, setListOfExtraFiles] = useState([]);
	const hasAnyFiles = listOfFiles.length > 0 || listOfExtraFiles.length > 0;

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
			<section>
					<Link to="/">Back to Projects</Link>
					<h1>Files</h1>
		{hasAnyFiles && (
			<DisplayAllFiles
				key={projectId}
				token={token}
				listOfFiles={listOfFiles}
				listOfExtraFiles={listOfExtraFiles}
			/>
		)}
			</section>
	);
}

function buildDownloadHref(file) {
	const url = file?.url;
	if (!url) return null;

	const filename = file?.filename ?? file?.name ?? "download";
	const params = new URLSearchParams({ url, filename });
	return `/api/v1/attachments/download?${params.toString()}`;
}

function formatFileTags(tags) {
	if (!Array.isArray(tags) || tags.length === 0) return "Tags: N/A";
	return tags.join(", ");
}

function formatPlaylists(playlists) {
	if (!Array.isArray(playlists) || playlists.length === 0) return "Playlists: N/A";
	return playlists.join(", ");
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

//Download Modal - combine zip & sequential downloads because it's one menu with both options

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
		//for sequential downloads use same method as zip download but trigger individual downloads for each file instead of one blob
		for (const file of selectedFiles) {
			const href = buildDownloadHref(file);
			if (!href) continue;
			const a = document.createElement("a");
			a.href = href;
			a.download = file.filename ?? file.name ?? "file";
			a.click();
			//small delay to avoid overwhelming the browser with multiple download prompts at once - adjust as needed
			await new Promise((resolve) => setTimeout(resolve, 300));
		}
		setIsDownloading(false);
		onClose();
	}

	return(
		<div className="modal-overlay">
			<div className="modal">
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

function DisplayAllFiles({ listOfFiles, token, listOfExtraFiles }) {
	//Add use memo to avoid recomputing the combined list on every render, only when the inputs change
	const combinedFiles = useMemo(
		() => mergeFiles(listOfFiles, listOfExtraFiles),
		[listOfFiles, listOfExtraFiles]
	);
	const [searchText, setSearchText] = useState("");
	const [searchField, setSearchField] = useState("filename");
	const [sortKey, setSortKey] = useState(null); // 'name' | 'creator' | 'playlist'
	const [sortDir, setSortDir] = useState("asc"); // 'asc' | 'desc'

	//stores which rows are checked using a set
	const [selectedRowKeys, setSelectedRowKeys] = useState(() => new Set());
	const [showDownloadModal, setShowDownloadModal] = useState(false);
	const [view, setView] = useState("list");

	//only changes if the searchField or searchText changes
	const filteredFiles = useMemo(() => {
		const term = normalizeText(searchText).trim();
		if (!term) return combinedFiles;

		//run filter for each file, if callback returns true, keep file in filteredFiles, return array
		return combinedFiles.filter((file) => {
			//if all fields, check if any field contains the search term
			if (searchField === "all") {
				return ["filename", "creator", "type", "playlist", "tags"].some((field) =>
					normalizeText(getFileFieldText(file, field)).includes(term)
				);
			}
			//else checks specific field for saerch term
			return normalizeText(getFileFieldText(file, searchField)).includes(term);
		});
	}, [combinedFiles, searchField, searchText]);

	const selectedFiles = combinedFiles.filter((f) =>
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

	//allSelected is only true when selection set is the visible keys
	const allSelected =
		visibleRowKeys.length > 0 &&
		selectedRowKeys.size === visibleRowKeys.length &&
		visibleRowKeys.every((key) => selectedRowKeys.has(key));

	// when all visible files are selected, toggle select all will clear selection for visible files,
	// otherwise it will select all visible files
	const toggleSelectAll = () => {
		//if all selected, clear selection, otherwise select all visible
		if (allSelected) {
			setSelectedRowKeys(new Set());
			return;
		}
		setSelectedRowKeys(new Set(visibleRowKeys));
	};

	const fileRowList = filesToRender.map((file) => {
		const rowKey = String(file.id)				
		const isSelected = selectedRowKeys.has(rowKey);

		return (
			<tr key={rowKey}>
				<td>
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
				<td>{file?.id}</td>
				<td>
					{(() => {
						const href = buildDownloadHref(file);
						const label = file?.name ?? file?.filename ?? "Unknown";
						if (!href) return label;
						return <a href={href}>{label}</a>;
					})()}
				</td>
				<td>{formatCreatorName(file?.student)}</td>
				<td>.{getFileExtension(file?.filename ?? file?.name)}</td>
				<td>{formatPlaylists(file?.playlists)}</td>
				<td>{formatFileTags(file?.tags)}</td>
			</tr>
		);
	});

	return (
		<>
			<div className="files-filterbar">
				<input
					id="file-search"
					type="search"
					value={searchText}
					onChange={(e) => setSearchText(e.target.value)}
					placeholder="Filter search"
					aria-label="Search files"
				/>
				<select
					id="file-search-field"
					value={searchField}
					onChange={(e) => setSearchField(e.target.value)}
					aria-label="Select field to search"
				>
					<option value="filename">Filename</option>
					<option value="creator">File creator</option>
					<option value="type">File type</option>
					<option value="playlist">Playlist</option>
					<option value="tags">Tags</option>
					<option value="all">All fields</option>
				</select>
				<p>
					{filesToRender.length} files
				</p>
			</div>

			<div>
				<p>{selectedRowKeys.size} selected</p>
				<button
					onClick={() => setShowDownloadModal(true)}
					disabled={selectedFilesCount === 0}
				>
					Download Selected Files
				</button>
				<button onClick={() => setView("list")} title="List view">
					☰
				</button>
				<button onClick={() => setView("thumbnail")} title="Thumbnail view">
					⊞
				</button>
			</div>

			{view === "list" && (
				<table>
					<caption>All Files</caption>
					<thead>
						<tr>
							<th scope="col">
								<input
									type="checkbox"
									checked={allSelected}
									onChange={toggleSelectAll}
									aria-label="Select all files"
								/>
							</th>
							<th scope="col">Select</th>
							<th scope="col">ID</th>
							<th scope="col">
								<button
									type="button"
									className={sortKey === "name" ? "sort-btn sort-btn--active" : "sort-btn"}
									onClick={() => toggleSort("name")}
								>
									File Name <span className="sort-icon" aria-hidden="true">{sortArrow("name")}</span>
								</button>
							</th>
							<th scope="col">
								<button
									type="button"
									className={sortKey === "creator" ? "sort-btn sort-btn--active" : "sort-btn"}
									onClick={() => toggleSort("creator")}
								>
									Created By <span className="sort-icon" aria-hidden="true">{sortArrow("creator")}</span>
								</button>
							</th>
							<th scope="col">File Type</th>
							<th scope="col">
								<button
									type="button"
									className={sortKey === "playlist" ? "sort-btn sort-btn--active" : "sort-btn"}
									onClick={() => toggleSort("playlist")}
								>
									Playlist <span className="sort-icon" aria-hidden="true">{sortArrow("playlist")}</span>
								</button>
							</th>
							<th scope="col">Tags</th>
						</tr>
					</thead>
					<tbody>{fileRowList}</tbody>
				</table>
			)}

			{view === "thumbnail" && (
				<div className="thumbnail-grid">
					{filesToRender.map((file) => {
						const rowKey = String(file.id);
						const isSelected = selectedRowKeys.has(rowKey);
						const fileName = file?.name ?? file?.filename ?? "Unknown";
						const href = buildDownloadHref(file);

						return (
							<div key={rowKey} className="thumbnail-card">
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
									<a href={href ?? "#"} onClick={(e) => !href && e.preventDefault()}>
										<img src={file.image} alt={fileName} className="thumbnail-img" />
									</a>
								) : (
									<div className="thumbnail-placeholder">No Image</div>
								)}
								<div className="thumbnail-info">
									{href ? <a href={href}>{fileName}</a> : <strong>{fileName}</strong>}
									<span>{formatCreatorName(file?.student)}</span>
									<span>.{getFileExtension(file?.filename ?? file?.name)}</span>
									<span>{formatPlaylists(file?.playlists)}</span>
									<span>{formatFileTags(file?.tags)}</span>
									{href && <a href={href}>Download File</a>}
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
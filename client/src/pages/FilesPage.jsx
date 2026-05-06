import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import "./FilesPage.css";
import "./Modal.css";

function FilesPage({ token }) {
    const { projectId } = useParams();
    const [listOfFiles, setListOfFiles] = useState([]);
    const [listOfExtraFiles, setListOfExtraFiles] = useState([]);
	const hasAnyFiles = listOfFiles.length > 0 || listOfExtraFiles.length > 0;

	useEffect(() => {
		if (!token || !projectId) return;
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

    return (
        <section>
            <Link to="/">Back to Projects</Link>
            <h1>Files</h1>
			{hasAnyFiles && (
				<DisplayAllFiles
					key={projectId}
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
	if (!Array.isArray(tags) || tags.length === 0) return "N/A";
	return tags.join(", ");
}

function formatPlaylists(playlists) {
	if (!Array.isArray(playlists) || playlists.length === 0) return "N/A";
	return playlists.join(", ");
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

function DownloadFiles({ selectedFiles, onClose}){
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

	
}

function DisplayAllFiles({ listOfFiles, listOfExtraFiles }) {
	//Add use memo to avoid recomputing the combined list on every render, only when the inputs change
	const combinedFiles = useMemo(
		() => mergeFiles(listOfFiles, listOfExtraFiles),
		[listOfFiles, listOfExtraFiles]
	);

	//stores which rows are checked using a set
	const [selectedRowKeys, setSelectedRowKeys] = useState(() => new Set());

	console.log(combinedFiles);

	const fileRowList = combinedFiles.map((file) => {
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
				<td>{file?.student}</td>
				<td>.{getFileExtension(file?.filename ?? file?.name)}</td>
				<td>{formatPlaylists(file?.playlists)}</td>
				<td>{formatFileTags(file?.tags)}</td>
			</tr>
		);
	});

	return (
		<table>
			<caption>All Files</caption>
			<thead>
				<tr>
					<th scope="col">Select</th>
					<th scope="col">ID</th>
					<th scope="col">File Name</th>
					<th scope="col">Created By</th>
					<th scope="col">Type</th>
					<th scope="col">Playlist</th>
					<th scope="col">Tags</th>
				</tr>
			</thead>
			<tbody>{fileRowList}</tbody>
		</table>
	);
}

export default FilesPage;
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import "./ProjectsPage.css";
import "./Modal.css";

function normalizeText(value) {
	return String(value ?? "").toLowerCase();
}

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

function formatTags(tagsData) {
	const tags = Array.isArray(tagsData) ? tagsData : [];
	const tagList = tags
		.map((tag) => tag?.name)
		.filter(Boolean)
		.join(", ");
	return tagList || "Tags: N/A";
}

function formatCreatorName(createdByData) {
	const creatorName = createdByData?.name?.trim();
	return creatorName || "Unknown creator";
}

function ProjectsPage({ token, setToken, listOfProjects, setListOfProjects }) {
	const [errorMessage, setError] = useState();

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

	return (
		<section>
			<h1>Authenticate to autodesk</h1>
			{errorMessage && <p>Error: {errorMessage}</p>}
			<AuthenticateAutodesk setToken={setToken} setError={setError} />
			{listOfProjects.length > 0 && (
				<DisplayAllProjects listOfProjects={listOfProjects} token={token} />
			)}
		</section>
	);
}

function AuthenticateAutodesk({ setToken, setError }) {
	const authenticate = async (formData) => {
		axios
			.post(
				"/api/v1/auth/me",
				{
					username: formData.get("username"),
					password: formData.get("password"),
				},
				{
					headers: {
						"Content-Type":"application/json",
					},
				},
			)
			.then(function (response) {
				setError(undefined);
				setToken(response.data.token);
				console.log(response);
			})
			.catch(function (error) {
				setToken(undefined);
				if (error.response) {
					setError(`${JSON.stringify(error.response.data)}`);
				} else {
					setError(`${error.code}:${error.message}`);
				}
			});
	};

	return (
		<section>
			<form action={authenticate} method="POST">
				<label htmlFor="username">Input username:</label>
				<input name="username" id="username" />
				<label htmlFor="password">Input password:</label>
				<input name="password" id="password" type="password" />
				<button type="submit">submit</button>
			</form>
		</section>
	);
}

function DownloadProject({ project, token, onClose }){
	const [isDownloading, setIsDownloading] = useState(false);
	const [error, setError] = useState(null);
	
	const projectName = project?.attributes?.name ?? `project_${project?.id}`;

	//download code referenced from: https://stackoverflow.com/questions/50694881/how-to-download-file-in-react-js
	const handleDownload = async () => {
		setIsDownloading(true);
		setError(null);
		try{
			const response = await fetch(`/api/v1/projects/${project.id}/download`, {
				method: "POST",
				headers: {
					Authorization: token,
					"Content-Type": "application/json"
				},
				//send project name in body to be used as zip filename on backend
				body: JSON.stringify({ projectName })
			});

			if(!response.ok) throw new Error(`Download failed: ${response.statusText}`);

			//create blob from response
			const blob = await response.blob();
			const a = document.createElement("a");
			//create temporary object URL from blob that a tag points to
			a.href = URL.createObjectURL(blob);
			a.download = `${projectName}.zip`;
			//simulate click to trigger download
			a.click();
			URL.revokeObjectURL(a.href);
			a.remove();
			onClose();

		} catch (error){
			setError("Download failed");
			console.error("Download failed", error);
		} finally{
			setIsDownloading(false);
		}
	}
	return (
		<div className="modal-overlay">
			<div className="modal">
				<h2>Download Project</h2>
				<p>
					Downloads all assets for <strong>{projectName}</strong> as a ZIP file,
					organized by student, tag, and file type.
				</p>
				<p className="modal-folder-preview">
					📁 {projectName} / Student / Tag / FileType / filename
				</p>
				{error && <p className="modal-error">{error}</p>}
				<div className="modal-actions">
					<button className="modal-cancel" onClick={onClose} disabled={isDownloading}>
						Cancel
					</button>
					<button onClick={handleDownload} disabled={isDownloading}>
						{isDownloading ? "Downloading..." : "Download Project"}
					</button>
				</div>
			</div>
		</div>
	);
}

function DownloadSelectedProjects({ projects, token, onClose }){
	const [isDownloading, setIsDownloading] = useState(false);
	const [error, setError] = useState(null);
	const [currentIndex, setCurrentIndex] = useState(0);

	const total = Array.isArray(projects) ? projects.length : 0;

	const handleDownload = async () => {
		if (!total || isDownloading) return;
		setIsDownloading(true);
		setError(null);
		setCurrentIndex(0);

		try {
			for (let i = 0; i < total; i++) {
				const project = projects[i];
				const projectName = project?.attributes?.name ?? `project_${project?.id}`;

				const response = await fetch(`/api/v1/projects/${project.id}/download`, {
					method: "POST",
					headers: {
						Authorization: token,
						"Content-Type": "application/json",
					},
					//send project name in body to be used as zip filename on backend
					body: JSON.stringify({ projectName }),
				});

				if (!response.ok) throw new Error(`Download failed: ${response.statusText}`);

				const blob = await response.blob();
				const a = document.createElement("a");
				//create temporary object URL from blob that a tag points to
				a.href = URL.createObjectURL(blob);
				a.download = `${projectName}.zip`;
				//simulate click to trigger download
				a.click();
				URL.revokeObjectURL(a.href);
				a.remove();

				setCurrentIndex(i + 1);
				// small pause so browser has time to start download
				// keeps downloads from clobbering one another in some browsers
				// 250ms was chosen as a pragmatic default
				// adjust if you need faster throughput
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
			onClose();
		} catch (err) {
			setError("Batch download failed");
			console.error("Batch download failed", err);
		} finally {
			setIsDownloading(false);
		}
	};

	return (
		<div className="modal-overlay">
			<div className="modal">
				<h2>Download Selected Projects</h2>
				<p>Downloads {total} selected project(s) as individual ZIP files.</p>
				<p className="modal-folder-preview">{currentIndex > 0 ? `Downloading ${currentIndex} of ${total}` : "Ready"}</p>
				{error && <p className="modal-error">{error}</p>}
				<div className="modal-actions">
					<button className="modal-cancel" onClick={onClose} disabled={isDownloading}>
						Cancel
					</button>
					<button onClick={handleDownload} disabled={isDownloading || total === 0}>
						{isDownloading ? "Downloading..." : "Download Selected"}
					</button>
				</div>
			</div>
		</div>
	);
}

function DisplayAllProjects({ listOfProjects, token }) {
	const [downloadProject, setDownloadProject] = useState(null);
	const [selectedProjectKeys, setSelectedProjectKeys] = useState(() => new Set());
	const [downloadSelectedOpen, setDownloadSelectedOpen] = useState(false);
	const [searchText, setSearchText] = useState("");
	const [searchField, setSearchField] = useState("name");
	const [sortKey, setSortKey] = useState(null); // 'name' | 'creator' | 'createdAt'
	const [sortDir, setSortDir] = useState("asc"); // 'asc' | 'desc'

	const [view, setView] = useState("list");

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
	
		//run filter for each project, if callback returns true, keep project in filteredProjects, return array
		return listOfProjects.filter((project) => {
			//if all fields, check if any field contains the search term
			if (searchField === "all") {
				return ["name", "creator", "createdAt", "tags"].some((field) =>
					normalizeText(getProjectFieldText(project, field)).includes(term),
				);
			}
			//else checks specific field for saerch term
			return normalizeText(getProjectFieldText(project, searchField)).includes(term);
		});
	}, [listOfProjects, searchField, searchText]);

	const selectedProjects = filteredProjects.filter((project) =>
		selectedProjectKeys.has(String(project.id)),
	);

	//re-computed when DisplayAllProjects re-renders
	const projectsToRender = sortProjects(filteredProjects, sortKey, sortDir);

	return (
		<>
			<div className="files-filterbar">
				<input
					id="project-search"
					type="search"
					value={searchText}
					onChange={(e) => setSearchText(e.target.value)}
					placeholder="Filter search"
					aria-label="Search projects"
				/>
				<select
					id="project-search-field"
					value={searchField}
					onChange={(e) => setSearchField(e.target.value)}
					aria-label="Select field to search"
				>
					<option value="name">Project name</option>
					<option value="creator">Project creator</option>
					<option value="createdAt">Date created</option>
					<option value="tags">Tags</option>
					<option value="all">All fields</option>
				</select>
				<p>{projectsToRender.length} projects</p>
			</div>

			<div>
				<button
					onClick={() => setDownloadSelectedOpen(true)}
					disabled={selectedProjects.length === 0}
				>
					Download Selected Projects
				</button>
				<button
					onClick={() => setView("list")}
					title="List view"
				>☰</button>
				<button
					onClick={() => setView("thumbnail")}
					title="Thumbnail view"
				>⊞</button>
			</div>

			{view === "list" && (
				<table>
					<caption>All Projects</caption>
					<thead>
						<tr>
							<th scope="col">Select</th>
							<th scope="col">Project ID</th>
							<th scope="col">
								<button
									type="button"
									className={sortKey === "name" ? "sort-btn sort-btn--active" : "sort-btn"}
									onClick={() => toggleSort("name")}
								>
									Project Name <span className="sort-icon" aria-hidden="true">{sortArrow("name")}</span>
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
							<th scope="col">
								<button
									type="button"
									className={sortKey === "createdAt" ? "sort-btn sort-btn--active" : "sort-btn"}
									onClick={() => toggleSort("createdAt")}
								>
									Date Created <span className="sort-icon" aria-hidden="true">{sortArrow("createdAt")}</span>
								</button>
							</th>
							<th scope="col">Tags</th>
							<th scope="col">Download</th>
						</tr>
					</thead>
					<tbody>
						{projectsToRender.map((project) => (
							<tr key={project.id}>
								<td>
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
								<td>{project?.id}</td>
								<td>
									<Link to={`/projects/${project.id}`}>
										{project?.attributes?.name}
									</Link>
								</td>
								<td>{formatCreatorName(project?.relationships?.created_by?.data)}</td>
								<td>{formatIsoDate(project?.attributes?.created_at)}</td>
								<td>{formatTags(project?.relationships?.tags?.data)}</td>
								<td>
									<button onClick={() => setDownloadProject(project)}>
										Download Project
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}

			{view === "thumbnail" && (
				<div className="thumbnail-grid">
					{projectsToRender.map((project) => {
						return(
							<div key={project.id} className="thumbnail-card">
								<input
									className="thumbnail-checkbox"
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
								<Link to={`projects/${project.id}`}>
									{project?.attributes?.image ? <img src={project?.attributes?.image} alt={project?.attributes?.name} className="thumbnail-img" /> : <div className="thumbnail-placeholder">No Image</div>}
								</Link>
								<div className="thumbnail-info">
									<Link to={`projects/${project.id}`}>
										<strong>{project?.attributes?.name}</strong>
									</Link>
									<span>{formatCreatorName(project?.relationships?.created_by?.data)}</span>
									<span>{formatIsoDate(project?.attributes?.created_at)}</span>
									<span>{formatTags(project?.relationships?.tags?.data)}</span>
									<button onClick={() => setDownloadProject(project)}>
										Download Project
									</button>
								</div>
							</div>
						);
					})}
				</div>
			)}
			{downloadProject && (
				<DownloadProject
					project={downloadProject}
					token={token}
					onClose={() => setDownloadProject(null)}
				/>
			)}
			{downloadSelectedOpen && (
				<DownloadSelectedProjects
					projects={selectedProjects}
					token={token}
					onClose={() => setDownloadSelectedOpen(false)}
				/>
			)}
		</>
	);
}

export default ProjectsPage;

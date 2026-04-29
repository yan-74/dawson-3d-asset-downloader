import "./FilesPage.css";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";


function FilesPage({ token }) {
    const { projectId } = useParams();
    const [listOfFiles, setListOfFiles] = useState([]);
    const [listOfExtraFiles, setListOfExtraFiles] = useState([]);
	const hasAnyFiles = listOfFiles.length > 0 || listOfExtraFiles.length > 0;
    return (
        <section>
            <Link to="/">Back to Projects</Link>
            <h1>Files</h1>
            <FetchAllFiles token={token} setListOfFiles={setListOfFiles} projectId={projectId} />
            <FetchExtraFiles token={token} setListOfExtraFiles={setListOfExtraFiles} projectId={projectId} />
			{hasAnyFiles && (
				<DisplayAllFiles listOfFiles={listOfFiles} listOfExtraFiles={listOfExtraFiles} />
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

function FetchAllFiles({ token, setListOfFiles, projectId }) {
	const fetchAllFiles = async () => {
		axios
			.post(`/api/v1/versions/${projectId}`, null, {
				headers: { Authorization: token },
			})
			.then(function (response) {
				const { data } = response.data;
				setListOfFiles(data);
				console.log(response);
			})
			.catch(function (error) {
				console.log(error);
			});
	};

	return (
		<section>
			<button onClick={fetchAllFiles}>Fetch all Files</button>
		</section>
	);
}

function FetchExtraFiles({ token, setListOfExtraFiles, projectId }) {
	const fetchExtraFiles = async () => {
		axios
			.post(`/api/v1/attachments/${projectId}/crossreference`, null, {
				headers: { Authorization: token },
			})
			.then(function (response) {
				setListOfExtraFiles(response.data?.missingFiles ?? []);
				console.log(response);
			})
			.catch(function (error) {
				console.log(error);
			});
	};

	return (
		<section>
			<button onClick={fetchExtraFiles}>Fetch Extra Files</button>
		</section>
	);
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

function DisplayAllFiles({ listOfFiles, listOfExtraFiles }) {
	const combinedFiles = mergeFiles(listOfFiles, listOfExtraFiles);

	const fileRowList = combinedFiles.map((file, index) => (
		<tr key={file?.id ?? `row-${index}`}> 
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
		</tr>
	));

	return (
		<table>
			<caption>All Files</caption>
			<thead>
				<tr>
					<th scope="col">ID</th>
					<th scope="col">Name</th>
					<th scope="col">Student</th>
				</tr>
			</thead>
			<tbody>{fileRowList}</tbody>
		</table>
	);
}

export default FilesPage;
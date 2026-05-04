import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import "./ProjectsPage.css";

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
	return tags
		.map((tag) => tag?.name)
		.filter(Boolean)
		.join(", ");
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
			{/* <FetchAllVersion token={token} /> */}
			{/* <FetchAttachments token={token} /> */}
			{listOfProjects.length > 0 && (
				<DisplayAllProjects listOfProjects={listOfProjects} />
			)}
		</section>
	);
}

function AuthenticateAutodesk({ setToken, setError }) {
	const authenticate = async (formData) => {
		axios
			.post(
				"https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
				{
					username: formData.get("username"),
					password: formData.get("password"),
					grant_type: "password",
				},
				{
					headers: {
						"Content-Type": "application/x-www-form-urlencoded",
						Accept: "application/json",
					},
				},
			)
			.then(function (response) {
				setError(undefined);
				setToken(response.data.access_token);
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

function DisplayAllProjects({ listOfProjects }) {
	console.log(listOfProjects);
	const projectRowList = listOfProjects.map((project) => (
		<tr key={project.id}>
			<td>{project?.id}</td>
			<td>
				<Link to={`/projects/${project.id}`}>
					{project?.attributes?.name}
				</Link>
			</td>
			<td>{project?.relationships?.created_by?.data?.name}</td>
			<td>{formatIsoDate(project?.attributes?.created_at)}</td>
			<td>{formatTags(project?.relationships?.tags?.data)}</td>
		</tr>
	));

	return (
		<table>
			<caption>All Projects</caption>
			<thead>
				<tr>
					<th scope="col">Project ID</th>
					<th scope="col">Project Name</th>
					<th scope="col">Created By</th>
					<th scope="col">Date Created</th>
					<th scope="col">Tags</th>
				</tr>
			</thead>
			<tbody>{projectRowList}</tbody>
		</table>
	);
}

/*function FetchAllVersion({ token }) {
	const fetchVersions = async (formData) => {
		axios
			.post(`/api/v1/versions/${formData.get("projectid")}`, null, {
				headers: { Authorization: token },
			})
			.then(function (response) {
				console.log(response);
			})
			.catch(function (error) {
				console.log(error);
			});
	};

	return (
		<section>
			<h1>Fetch Versions</h1>
			<form action={fetchVersions} method="POST">
				<label htmlFor="projectid">Enter project id:</label>
				<input name="projectid" id="projectid" />
				<button type="submit">submit</button>
			</form>
		</section>
	);
}

function FetchAttachments({ token }) {
	const fetchVersions = async (formData) => {
		axios
			.post(
				`/api/v1/attachments/${formData.get("projectid")}/crossreference`,
				null,
				{
					headers: { Authorization: token },
				},
			)
			.then(function (response) {
				console.log(response);
			})
			.catch(function (error) {
				console.log(error);
			});
	};

	return (
		<section>
			<h1>Fetch Attachment</h1>
			<form action={fetchVersions} method="POST">
				<label htmlFor="projectid">Enter project id:</label>
				<input name="projectid" id="projectid" />
				<button type="submit">submit</button>
			</form>
		</section>
	);
}*/

export default ProjectsPage;

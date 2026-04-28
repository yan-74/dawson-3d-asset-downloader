import { useState } from "react";
import axios from "axios";
import { Link, useLocation } from "react-router-dom";
import "./ProjectsPage.css";

function ProjectsPage() {
	const location = useLocation();
	const [token, setToken] = useState(location.state?.token);
	const [errorMessage, setError] = useState();
	const [listOfProjects, setListOfProjects] = useState([]);

	return (
		<section>
			<h1>Authenticate to autodesk</h1>
			{errorMessage && <p>Error: {errorMessage}</p>}
			<AuthenticateAutodesk setToken={setToken} setError={setError} />
			<FetchAllProjects token={token} setListOfProjects={setListOfProjects} />
			<FetchAllVersion token={token} />
			<FetchAttachments token={token} />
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

function FetchAllProjects({ token, setListOfProjects }) {
	const fetchAllProjects = async () => {
		axios
			.post("/api/v1/projects/", null, {
				headers: { Authorization: token },
			})
			.then(function (response) {
				const { data } = response.data;
				setListOfProjects(data);
				console.log(response);
			})
			.catch(function (error) {
				console.log(error);
			});
	};

	return (
		<section>
			<button onClick={fetchAllProjects}>Fetch all Projects</button>
		</section>
	);
}

function DisplayAllProjects({ listOfProjects, token }) {
	const projectRowList = listOfProjects.map((project) => (
		<tr key={project.id}>
			<td>{project["id"]}</td>
			<td>
				<Link to={`/projects/${project.id}`} state={{ token: token }}>
					{project["attributes"]["name"]}
				</Link>
			</td>
			<td>{project["type"]}</td>
		</tr>
	));

	return (
		<table>
			<caption>All Projects</caption>
			<thead>
				<tr>
					<th scope="col">ID</th>
					<th scope="col">Name</th>
					<th scope="col">Type</th>
				</tr>
			</thead>
			<tbody>{projectRowList}</tbody>
		</table>
	);
}

function FetchAllVersion({ token }) {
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
}

export default ProjectsPage;

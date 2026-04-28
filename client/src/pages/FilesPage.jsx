import "./FilesPage.css";
import { useParams, Link, useLocation } from "react-router-dom";


function FilesPage() {
    const { projectId } = useParams();
    const location = useLocation();
    const token = location.state?.token;
    return (
        <section>
            <Link to="/projects" state={{ token: token }}>Back to Projects</Link>
            <h1>Files</h1>
            <p>This page is under construction.</p>
            <p>Project ID: {projectId}</p>
        </section>
    );
}

export default FilesPage;
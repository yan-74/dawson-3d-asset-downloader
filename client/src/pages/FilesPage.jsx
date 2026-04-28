import "./FilesPage.css";
import { useParams, Link } from "react-router-dom";


function FilesPage({ token }) {
    const { projectId } = useParams();
    return (
        <section>
            <Link to="/">Back to Projects</Link>
            <h1>Files</h1>
            <p>This page is under construction.</p>
            <p>Project ID: {projectId}</p>
        </section>
    );
}

export default FilesPage;
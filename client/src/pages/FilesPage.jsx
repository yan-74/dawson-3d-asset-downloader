import "./FilesPage.css";
import { useParams, Link } from "react-router-dom";


function FilesPage() {
    const { projectId } = useParams();

    return (
        <section>
            <Link to="/projects">Back to Projects</Link>
            <h1>Files</h1>
            <p>This page is under construction.</p>
            <p>Project ID: {projectId}</p>
        </section>
    );
}

export default FilesPage;
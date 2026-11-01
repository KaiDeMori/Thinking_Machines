import "./styles/pre_alpha_banner.css";
import { otis_client_version_VQXZKJ } from "./otis_version/otis_client_version";

const version_line = document.querySelector(".pre-alpha-banner-version");
if (version_line) version_line.textContent = `v${otis_client_version_VQXZKJ}`;

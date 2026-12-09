import { DetailPage } from "../../detailPage";
import { getTribeHomeBySlugProps } from "../../server/tribeHomePage";

// The [id] segment holds a tribe slug: /tribes/liberland is the tribe's homepage.
export const getServerSideProps = getTribeHomeBySlugProps;

export default DetailPage;

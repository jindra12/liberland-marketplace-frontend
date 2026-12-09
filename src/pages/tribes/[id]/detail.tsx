import { DetailPage } from "../../../detailPage";
import { getTribeDetailBySlugProps } from "../../../server/tribeDetailPage";

// The [id] segment holds a tribe slug: /tribes/liberland/detail.
export const getServerSideProps = getTribeDetailBySlugProps;

export default DetailPage;

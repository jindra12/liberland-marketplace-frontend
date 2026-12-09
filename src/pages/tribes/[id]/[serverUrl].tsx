import { DetailPage } from "../../../detailPage";
import { getTribeDetailByIdProps } from "../../../server/tribeDetailPage";

export const getServerSideProps = getTribeDetailByIdProps;

export default DetailPage;

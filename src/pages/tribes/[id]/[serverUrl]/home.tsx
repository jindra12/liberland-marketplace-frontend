import { DetailPage } from "../../../../detailPage";
import { getTribeHomeByIdProps } from "../../../../server/tribeHomePage";

export const getServerSideProps = getTribeHomeByIdProps;

export default DetailPage;

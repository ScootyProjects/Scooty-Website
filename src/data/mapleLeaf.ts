/** The flag's maple leaf, in a box 4030 wide and tall, centred on 0,0 across and about 0,15 down. */
export const LEAF_PATH =
  'm-90 2030 45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z';
export const LEAF_VIEWBOX = '-2015 -2000 4030 4030';
export const LEAF_SPAN = 4030;

/** The leaf's height on CanadaStory's stage, for CSS and for the canvas drawn over it. They must agree. */
export const LEAF_CSS_SIZE = 'min(88%, 124vw)';
export const leafSize = (width: number, height: number) => Math.min(height * 0.88, width * 1.24);

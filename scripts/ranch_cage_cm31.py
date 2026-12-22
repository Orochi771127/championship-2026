"""保健室: two beds, a treatment corner and a place to wait."""
from ranch_cage_medical import *
import ranch_cage_kit as kit


def build(F):
    B = kit.B; M = base(**MED)
    floor(F, M)
    cabinet(M, 23, 12.5, EDGE, w=1.80)
    bed(M, 71, 27, -EDGE, 'bed-1', L=2.05, W=1.0)
    B.at(71, 27, -EDGE); curtain(M, [(-1.24, -0.10), (-1.24, 0.60), (0.98, 0.60)], 'curtain-1', h=1.50); drip(M, 1.22, 0.36, 1.45, 'med_b')
    bed(M, 121, 27, EDGE, 'bed-2', L=2.05, W=1.0, sheet_='mint')
    B.at(121, 27, EDGE); curtain(M, [(1.24, -0.10), (1.24, 0.60), (-0.98, 0.60)], 'curtain-2', h=1.50); drip(M, -1.24, 0.36, 1.45, 'med_y')
    eye_chart(M, 165, 17.5); monitor(M, 183.5, 38, 0.0, h=0.86, w=0.50)
    scale(M, 14, 52, 'scale')
    desk(M, 71, 100.5, EDGE, inset=0.46, w=1.60); stool(M, 59, 88, 'mint_d')
    basket(M, 23, 87, 0.60, 'basket-1'); basket(M, 168, 88, 0.60, 'basket-2', 'blanket')
    # A bench for those who wait, against the front edge of the right half.
    B.frame = Matrix.Translation(P(121, 100.5)) @ Matrix.Rotation(-EDGE, 4, 'Z') @ Matrix.Translation((0, 0.42, 0))
    for x in (-0.62, 0.62):
        B.box(x, 0, 0, (0.07, 0.36, 0.26), M['steel_l'], bev=0.014)
    B.box(0, 0, 0.25, (1.56, 0.42, 0.05), M['oak'], bev=0.014)
    for k in range(3):
        B.box((k - 1) * 0.50, 0, 0.30, (0.47, 0.38, 0.075), M['mint' if k % 2 else 'blanket'], bev=0.028, seg=2)
    big_leaf_plant(M, 8, 33, r=0.20, h=0.32, count=11, reach=0.44, pot_mat='pot_w'); big_leaf_plant(M, 184.5, 76, r=0.19, h=0.30, count=11, reach=0.42, pot_mat='pot_b')
    return wall(M['oak'], M['mint_d'], M['iron'])

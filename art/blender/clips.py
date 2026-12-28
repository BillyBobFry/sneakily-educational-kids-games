"""The animations, worked out from a few sizes of the character so that everyone can share them."""

import math

from rig import *

TAU = math.tau


class Moves:
    def __init__(self, rig, leg=0.3, bounce=1.0, stance=0.02, heavy=0.0, archer=False, lean=0.0):
        self.rig = rig
        self.leg = leg
        self.bounce = bounce
        self.stance = stance
        self.heavy = heavy
        self.lean = lean

    def pose(self):
        p = Pose(self.rig)
        p.foot("l", x=self.stance, yaw=14)
        p.foot("r", x=-self.stance, yaw=-14)
        p.chest = turn(x=self.lean)
        p.head = turn(x=-self.lean)
        return p

    # How the hands usually hold things.
    def ready(self, p, sway=0.0):
        p.hand("r", P(-0.42, 0.42, -0.66 + sway), P(-0.62, 0.55, 0.62), P(0.6, 0.1, 0.6))
        p.hand("l", P(0.5, 0.42, -0.58 + sway), P(0.0, 0.05, 1), P(0.75, 1, 0))
        return p

    def idle(self, t, length=2.0):
        a = t / length * TAU
        p = self.pose()
        breath = math.sin(a)
        p.shift = P(0.012 * math.sin(a), 0, -0.018 + 0.014 * breath * self.bounce)
        p.hips = turn(y=1.2 * math.sin(a))
        p.chest = turn(x=self.lean + 2 * breath, y=-1.5 * math.sin(a))
        p.head = turn(x=-self.lean - 2 * math.sin(a - 0.6), y=2.5 * math.sin(a - 0.5), z=5 * math.sin(a))
        return self.ready(p, 0.03 * math.sin(a - 0.7))

    def bored(self, t, length=4.0):
        """Looks about, scratches and shifts from foot to foot."""
        a = t / length * TAU
        p = self.idle(t, 2.0)
        gaze = track((0, 0), (0.5, 28), (1.4, 32), (1.9, -30), (3.0, -26), (3.5, 0), (4, 0))(t)
        p.head = turn(x=-self.lean + 3, y=4 * math.sin(a), z=gaze)
        p.chest = turn(x=self.lean, z=gaze * 0.25)
        p.shift += P(0.03 * math.sin(a), 0, 0)
        return p

    def run(self, t, length=0.56):
        a = t / length * TAU
        p = self.pose()
        k = self.leg
        hop = abs(math.sin(a))
        p.shift = P(0.02 * math.cos(a), 0, (-0.03 + 0.085 * hop) * self.bounce)
        p.hips = turn(x=7, y=4 * math.cos(a), z=9 * math.sin(a))
        p.spine = turn(x=5, z=-6 * math.sin(a))
        p.chest = turn(x=self.lean + 4, y=-4 * math.cos(a), z=-14 * math.sin(a))
        p.head = turn(x=-self.lean - 12 + 4 * math.cos(a * 2 + 0.6), y=2 * math.cos(a), z=9 * math.sin(a))
        for s, sign, phase in (("l", 1, 0.0), ("r", -1, math.pi)):
            b = a + phase
            swing = math.cos(b)
            # Forward through the air, then back along the ground.
            up = max(0.0, math.sin(b))
            p.foot(s, x=-0.02 * sign, ahead=swing * -k, up=up * k * 0.62, pitch=-38 * max(0, math.sin(b + 0.9)) + 26 * max(0, -math.cos(b + 0.5)) * (up > 0), yaw=4 * sign)
        pump = math.sin(a)
        p.hand("r", P(-0.5, 0.3 + 0.32 * math.cos(a), -0.52 + 0.08 * pump), P(-0.42, 0.62, 0.72), P(0.7, 0.1, 0.5))
        p.hand("l", P(0.5, 0.4 - 0.22 * math.cos(a), -0.5 - 0.06 * pump), P(0.05, 0.12, 1), P(0.62, 0.9, 0))
        return p

    def chop(self, t, length=0.75):
        """Winds right back, then lands at 0.4 seconds."""
        p = self.pose()
        twist = track((0, 0), (0.24, 30), (0.4, -34), (0.52, -38), (length, 0))(t)
        nod = track((0, 0), (0.24, -15), (0.4, 26), (0.52, 24), (length, 0))(t)
        p.shift = P(0, track((0, 0), (0.24, -0.05), (0.4, 0.13), (0.52, 0.13), (length, 0))(t), track((0, -0.01), (0.24, 0.03), (0.4, -0.085), (0.52, -0.08), (length, -0.01))(t))
        p.hips = turn(x=nod * 0.25, z=twist * 0.35)
        p.spine = turn(x=nod * 0.35, z=twist * 0.3)
        p.chest = turn(x=self.lean + nod * 0.5, z=twist * 0.6)
        p.head = turn(x=-self.lean - nod * 0.75, z=-twist * 0.9)
        place = track((0, P(-0.42, 0.42, -0.66)), (0.12, P(-0.55, 0.0, 0.2)), (0.24, P(-0.3, -0.12, 0.86)), (0.33, P(-0.12, 0.6, 0.72)), (0.4, P(0.12, 0.96, -0.12)), (0.52, P(0.3, 0.72, -0.55)), (length, P(-0.42, 0.42, -0.66)))(t)
        up = track((0, P(-0.62, 0.55, 0.62)), (0.12, P(-0.3, -0.3, 0.9)), (0.24, P(0.15, -0.95, 0.25)), (0.33, P(0.1, 0.1, 1)), (0.4, P(0.12, 0.98, 0.05)), (0.52, P(0.4, 0.8, -0.45)), (length, P(-0.62, 0.55, 0.62)))(t)
        p.hand("r", place, up, P(0.9, 0.05, 0.4))
        p.hand("l", track((0, P(0.34, 0.5, -0.58)), (0.24, P(0.42, 0.72, -0.18)), (0.4, P(0.62, 0.05, -0.62)), (length, P(0.34, 0.5, -0.58)))(t), P(0.05, 0.05, 1), P(0.62, 0.9, 0))
        step = track((0, 0), (0.24, 0.02), (0.4, self.leg * 0.85), (0.55, self.leg * 0.85), (length, 0))(t)
        p.foot("l", x=0.03, ahead=step, up=0.12 * math.sin(math.pi * smooth((t - 0.2) / 0.2)) + 0.08 * math.sin(math.pi * smooth((t - 0.56) / (length - 0.56))), yaw=8)
        p.foot("r", x=-0.03, ahead=-step * 0.25, pitch=-22 * smooth((t - 0.3) / 0.1) * (1 - smooth((t - 0.55) / 0.15)), yaw=-26)
        return p

    def air(self, t, length=0.6):
        """Arms and legs everywhere."""
        a = t / length * TAU
        p = self.pose()
        p.hips = turn(x=6 * math.sin(a))
        p.chest = turn(x=self.lean - 10 + 5 * math.sin(a), z=9 * math.sin(a))
        p.head = turn(x=-12 + 7 * math.sin(a + 1), z=-6 * math.sin(a))
        p.hand("r", P(-0.78, 0.35 * math.cos(a), 0.45 + 0.32 * math.sin(a)), P(-0.5, 0.2, 0.9), P(0.5, 0.5, 0.2))
        p.hand("l", P(0.78, 0.35 * math.cos(a + 2.4), 0.45 + 0.32 * math.sin(a + 2.4)), P(0.4, 0.1, 0.9), P(0.6, 0.9, 0))
        for s, sign, phase in (("l", 1, 0), ("r", -1, math.pi)):
            b = a + phase
            p.foot(s, x=0.05 * sign, ahead=self.leg * 0.75 * math.cos(b), up=0.12 + self.leg * 0.35 * (1 + math.sin(b)), pitch=-28 + 18 * math.sin(b), yaw=12 * sign)
        return p

    def cheer(self, t, length=0.8):
        """Jumps with the sword held high."""
        u = t / length
        p = self.pose()
        jump = max(0.0, math.sin((u - 0.22) / 0.56 * math.pi)) if 0.22 < u < 0.78 else 0.0
        squash = track((0, 0.6), (0.14, 1), (0.24, 0), (0.76, 0), (0.88, 1), (1, 0.6))(u)
        p.shift = P(0, 0, 0.3 * jump * self.bounce - 0.085 * squash)
        p.spine = turn(x=5 * squash - 5 * jump)
        p.chest = turn(x=self.lean + 5 * squash - 9 * jump, y=4 * math.sin(u * TAU))
        p.head = turn(x=-self.lean - 6 - 8 * jump, y=7 * math.sin(u * TAU))
        lift = 0.55 + 0.42 * jump - 0.2 * squash
        p.hand("r", P(-0.42, 0.12, lift + 0.2), P(-0.18, 0.1, 1), P(0.3, 0.8, 0))
        p.hand("l", P(0.55, 0.28, lift - 0.05), P(0.2, 0.0, 1), P(0.3, 1, 0))
        p.elbows = {"l": P(1, -0.4, -0.5), "r": P(-1, -0.4, -0.5)}
        for s, sign in (("l", 1), ("r", -1)):
            p.foot(s, x=(0.03 + 0.05 * jump) * sign, ahead=-0.05 * jump, up=0.27 * jump * self.bounce, pitch=-38 * jump, yaw=18 * sign)
        return p

    def dazed(self, t, length=2.2):
        """Sitting on the ground, seeing stars."""
        a = t / length * TAU
        p = self.pose()
        low = self.rig.at["hips"].z - 0.17 - self.heavy
        p.shift = P(0, -0.08, -low)
        p.hips = turn(x=-12)
        p.spine = turn(x=8)
        p.chest = turn(x=self.lean + 8 + 2 * math.sin(a), y=4 * math.sin(a))
        p.head = turn(x=8 * math.cos(a), y=11 * math.sin(a))
        p.hand("r", P(-0.72, 0.12, -0.72), P(-0.75, 0.75, 0.05), P(0.1, 0.1, 1))
        p.hand("l", P(0.62, 0.2, -0.72), P(0.2, 0.35, 1), P(0.7, 0.9, 0))
        for s, sign in (("l", 1), ("r", -1)):
            p.foot(s, x=0.07 * sign, ahead=self.leg * 0.85, up=0.05, pitch=62, yaw=20 * sign)
        p.knees = {"l": P(0.3, 0.3, 1), "r": P(-0.3, 0.3, 1)}
        return p

    def hit(self, t, length=0.7):
        """Knocked back, wobbling on the heels."""
        p = self.pose()
        k = track((0, 0), (0.09, 1), (0.24, 0.75), (0.45, -0.18), (0.58, 0.05), (length, 0))(t)
        p.shift = P(0, -0.1 * k, -0.03 * abs(k))
        p.hips = turn(x=-7 * k)
        p.spine = turn(x=-12 * k)
        p.chest = turn(x=self.lean - 14 * k, z=10 * k)
        p.head = turn(x=-self.lean - 16 * k, y=12 * k)
        mix = lambda a, b: a * (1 - max(0, k)) + b * max(0, k)
        p.hand("r", mix(P(-0.42, 0.42, -0.66), P(-0.8, 0.3, 0.35)), mix(P(-0.62, 0.55, 0.62), P(-0.6, 0.0, 0.8)), P(0.6, 0.1, 0.6))
        p.hand("l", mix(P(0.34, 0.5, -0.58), P(0.8, 0.35, 0.3)), P(0.15 * k, 0.05, 1), P(0.45, 1, 0))
        p.foot("l", x=self.stance, ahead=-0.04 * k, up=0.02 * max(0, k), pitch=22 * max(0, k), yaw=14)
        p.foot("r", x=-self.stance, ahead=-0.1 * max(0, k), pitch=12 * max(0, k), yaw=-14)
        return p

    def taunt(self, t, length=1.2):
        """Beats its chest and shakes its weapon."""
        a = t / length * TAU
        p = self.pose()
        p.shift = P(0.03 * math.sin(a), 0, -0.05 + 0.035 * abs(math.sin(a * 2)))
        p.hips = turn(y=4 * math.sin(a))
        p.chest = turn(x=self.lean - 8, y=-6 * math.sin(a), z=6 * math.sin(a * 2))
        p.head = turn(x=-self.lean - 10 + 6 * math.sin(a * 2), z=10 * math.sin(a))
        p.hand("r", P(-0.55, 0.25, 0.62 + 0.18 * math.sin(a * 2)), P(-0.2 + 0.3 * math.sin(a * 2), 0.2, 1), P(0.4, 0.8, 0))
        p.hand("l", P(0.05, 0.62, -0.3 + 0.12 * math.sin(a * 4)), P(-0.8, 0.2, 0.5), P(-0.2, -1, 0))
        p.elbows["r"] = P(-1, -0.4, -0.5)
        p.elbows["l"] = P(1, 0, -0.3)
        return p

    def aim(self, t, length=2.0, loose=0.0):
        """Side on, with the bow drawn."""
        a = t / length * TAU
        p = self.pose()
        p.shift = P(0, 0, -0.02 + 0.006 * math.sin(a))
        p.hips = turn(z=-22)
        p.spine = turn(z=-14)
        p.chest = turn(x=self.lean - 6 - 5 * loose, z=-22 + 5 * loose)
        p.head = turn(x=6 + math.sin(a), z=54)
        # The chest is turned away, so aim back round to the front.
        ahead = Vector(turn(z=58) @ P(0, 1, 0.12 + 0.01 * math.sin(a)))
        across = Vector(turn(z=58) @ P(-1, 0, 0))
        p.hand("l", ahead * 0.98, P(0, 0, 1) - ahead * 0.1, ahead)
        p.hand("r", P(0.1, 0.42, 0.1) - ahead * (0.05 + 0.4 * loose), P(0, 0, 1), -across)
        p.elbows = {"l": P(0.3, 0, -1), "r": P(-1, -0.6, 0.35)}
        p.foot("l", x=0.02, ahead=self.leg * 0.45, yaw=-4)
        p.foot("r", x=-0.03, ahead=-self.leg * 0.35, yaw=-58)
        return p

    def shoot(self, t, length=0.5):
        return self.aim(0, 2.0, track((0, 0), (0.06, 1), (0.2, 0.7), (length, 0))(t))

    def all(self, *names):
        lengths = {"idle": 2.0, "bored": 4.0, "run": 0.56, "chop": 0.75, "air": 0.6, "cheer": 0.8, "dazed": 2.2, "hit": 0.7, "taunt": 1.2, "aim": 2.0, "shoot": 0.5}
        return {n: (lengths[n], getattr(self, n)) for n in names}

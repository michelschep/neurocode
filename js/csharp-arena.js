/* C# sources for the Tank Royale export of the built-in bots and NeuroBot 2.
   The brains are plain ports of the JavaScript; ArenaBot translates the Bot API into the same view of the world. */
const CS_COMMON=String.raw`// Arena coordinates: y points down and angles are clockwise radians.
public sealed record Target(int Id, double X, double Y, double V, double Head, double E, int Time);
public sealed record Shot(int Time, double P, double X, double Y);
public sealed record Hit(int Id, int Time);

public sealed class View
{
    public double X, Y, V, Head, Gun, Radar, Heat, E;
    public bool HitWall;
    public Target? Tgt;
    public SortedDictionary<int, Target> Seen = new();
    public Shot? Fired;
    public int? HitByTime;
    public Hit? MyHit;
    public View Copy() => (View)MemberwiseClone();
}

public sealed class Env
{
    public int Time;
    public Func<double> Rnd = Random.Shared.NextDouble;
    public Func<int, bool> Alive = _ => true;
    public int AliveCount = 2;
}

public readonly record struct Cmd(double Throttle, double Turn, double Gun, double Fire);

public interface IBrain { Cmd Tick(View b, Env s); }

// Survives between rounds.
public sealed class Memory
{
    public readonly Dictionary<string, double[]> GunBins = new();
    public double[]? Danger;
}

public static class M
{
    public const double W = 800, H = 600, R = 18, D = Math.PI / 180;
    public static double Clamp(double v, double a, double b) => v < a ? a : v > b ? b : v;

    public static double Wrap(double a)
    {
        a %= 2 * Math.PI;
        if (a > Math.PI) a -= 2 * Math.PI;
        if (a < -Math.PI) a += 2 * Math.PI;
        return a;
    }

    public static double Hypot(double x, double y) => Math.Sqrt(x * x + y * y);
    public static double TurnTo(double a, double max) => Clamp(a / max, -1, 1);

    public static double Aim(View b, Target t, double power, bool lead)
    {
        double x = t.X, y = t.Y;
        if (lead)
        {
            var n = Hypot(x - b.X, y - b.Y) / (20 - 3 * power);
            x = Clamp(x + Math.Cos(t.Head) * t.V * n, R, W - R);
            y = Clamp(y + Math.Sin(t.Head) * t.V * n, R, H - R);
        }
        return Wrap(Math.Atan2(y - b.Y, x - b.X) - b.Gun);
    }

    // Drive towards a heading, forwards or backwards, whichever needs less turning.
    public static (double Throttle, double Turn) Drive(View b, double angle, double speed)
    {
        var a = Wrap(angle - b.Head);
        var d = 1;
        if (Math.Abs(a) > Math.PI / 2) { a = Wrap(a + Math.PI); d = -1; }
        return (d * speed, TurnTo(a, 8 * D));
    }

    public static double Smooth(double x, double y, double angle, double o)
    {
        for (var i = 0; i < 24; i++)
        {
            double px = x + Math.Cos(angle) * 110, py = y + Math.Sin(angle) * 110;
            if (px > 30 && px < W - 30 && py > 30 && py < H - 30) break;
            angle += o * 0.15;
        }
        return angle;
    }
}`;

const CS_GUN=String.raw`public sealed record GunInfo(double Abs, int Dir, double Gf, double Mea, double Power);

// GuessFactor gun with virtual waves.
public sealed class GfGun
{
    public const int Bins = 31;
    private sealed record Wave(int Id, double X, double Y, double Abs, double Speed, int Dir, int Time, double[] Stats);
    private readonly Memory _mem;
    private readonly List<Wave> _waves = new();
    public GunInfo? Last;

    public GfGun(Memory mem) => _mem = mem;

    public static double Mea(double speed) => Math.Asin(8 / speed);
    public static int Index(double gf) => (int)M.Clamp(Math.Floor((gf + 1) / 2 * (Bins - 1) + 0.5), 0, Bins - 1);

    private static double Peak(double[] bins)
    {
        var k = 15;
        double best = -1;
        for (var i = 0; i < Bins; i++)
        {
            var v = bins[i] + 0.5 * ((i > 0 ? bins[i - 1] : 0) + (i < Bins - 1 ? bins[i + 1] : 0));
            if (v > best + 1e-9) { best = v; k = i; }
        }
        return best > 0 ? (double)k / (Bins - 1) * 2 - 1 : 0;
    }

    public (double Turn, double Fire) Tick(View b, Env s)
    {
        var t = b.Tgt;
        if (t == null) { Last = null; return (0, 0); }
        double dist = M.Hypot(t.X - b.X, t.Y - b.Y), abs = Math.Atan2(t.Y - b.Y, t.X - b.X), lat = t.V * Math.Sin(t.Head - abs);
        var p = dist < 150 ? 3 : Math.Min(1.7, b.E / 8);
        var speed = 20 - 3 * p;
        var key = t.Id + ":" + (Math.Abs(lat) < 2 ? 0 : Math.Abs(lat) < 6 ? 1 : 2) + (dist < 300 ? "n" : "f");
        var dir = lat < 0 ? -1 : 1;
        if (!_mem.GunBins.TryGetValue(key, out var bins)) _mem.GunBins[key] = bins = new double[Bins];

        for (var i = _waves.Count - 1; i >= 0; i--)
        {
            var w = _waves[i];
            if (w.Id != t.Id) continue;
            if ((s.Time - w.Time) * w.Speed >= M.Hypot(t.X - w.X, t.Y - w.Y))
            {
                w.Stats[Index(M.Wrap(Math.Atan2(t.Y - w.Y, t.X - w.X) - w.Abs) / Mea(w.Speed) * w.Dir)]++;
                _waves.RemoveAt(i);
            }
            else if (s.Time - w.Time > 100) _waves.RemoveAt(i);
        }

        if (s.Time - t.Time < 2) _waves.Add(new Wave(t.Id, b.X, b.Y, abs, speed, dir, s.Time, bins));

        var gf = Peak(bins);
        Last = new GunInfo(abs, dir, gf, Mea(speed), p);
        var a = M.Wrap(abs + dir * gf * Mea(speed) - b.Gun);
        return (M.TurnTo(a, 20 * M.D), Math.Abs(a) < 0.07 ? p : 0);
    }
}`;

const CS_SURF=String.raw`public sealed record EnemyWave(double X, double Y, double Speed, int Time, double Abs, int Dir);

// Wave surfing: dodge the wave that arrives first towards the least dangerous GuessFactor.
public sealed class SurferBrain : IBrain
{
    private readonly double[] _danger;
    private readonly GfGun _gun;
    private List<EnemyWave> _waves = new();
    private int _seenShot = -1, _seenHit = -1, _orbit = 1;

    public GunInfo? LastGun;
    public EnemyWave? LastWave;
    public double[] LastDanger = new double[3];

    public SurferBrain(Memory mem)
    {
        if (mem.Danger == null)
        {
            mem.Danger = new double[GfGun.Bins];
            for (var i = 0; i < GfGun.Bins; i++)
            {
                var g = (double)i / (GfGun.Bins - 1) * 2 - 1;
                mem.Danger[i] = Math.Exp(-g * g * 40) + 0.6 * Math.Exp(-(g - 0.7) * (g - 0.7) * 25);
            }
        }
        _danger = mem.Danger;
        _gun = new GfGun(mem);
    }

    private static double Eta(View b, Env s, EnemyWave w) => (M.Hypot(b.X - w.X, b.Y - w.Y) - (s.Time - w.Time) * w.Speed) / w.Speed;
    private static int WaveIndex(double x, double y, EnemyWave w) => GfGun.Index(M.Wrap(Math.Atan2(y - w.Y, x - w.X) - w.Abs) / GfGun.Mea(w.Speed) * w.Dir);

    public Cmd Tick(View b, Env s)
    {
        var f = b.Fired;
        if (f != null && f.Time != _seenShot)
        {
            _seenShot = f.Time;
            var abs = Math.Atan2(b.Y - f.Y, b.X - f.X);
            var lat = b.V * Math.Sin(b.Head - abs);
            _waves.Add(new EnemyWave(f.X, f.Y, 20 - 3 * f.P, f.Time - 1, abs, lat < 0 ? -1 : 1));
        }

        if (b.HitByTime is int h && h != _seenHit)
        {
            _seenHit = h;
            var hit = _waves.Find(w => Math.Abs((h - w.Time) * w.Speed - M.Hypot(b.X - w.X, b.Y - w.Y)) < 45);
            if (hit != null)
            {
                var k = WaveIndex(b.X, b.Y, hit);
                for (var i = 0; i < GfGun.Bins; i++) _danger[i] += 2.0 / (1 + (i - k) * (i - k));
            }
        }

        _waves = _waves.Where(w => (s.Time - w.Time) * w.Speed < M.Hypot(b.X - w.X, b.Y - w.Y) + 20).ToList();

        var t = b.Tgt;
        var (gt, fp) = _gun.Tick(b, s);
        LastGun = _gun.Last;
        LastWave = null;
        LastDanger = new double[3];
        if (t == null) return new Cmd(0, 0, 1, 0);

        var first = _waves.OrderBy(w => Eta(b, s, w)).FirstOrDefault();
        double cx = first?.X ?? t.X, cy = first?.Y ?? t.Y;
        var from = Math.Atan2(b.Y - cy, b.X - cx);
        var far = M.Hypot(b.X - cx, b.Y - cy) < 250 ? 0.35 : -0.05;
        double Heading(int o) => M.Smooth(b.X, b.Y, from + o * (Math.PI / 2 - far), o);

        if (first != null)
        {
            var best = 1e9;
            var pick = (O: _orbit, Speed: 8);
            foreach (var (o, spd) in new[] { (1, 8), (-1, 8), (_orbit, 0) })
            {
                double x = b.X, y = b.Y, v = Math.Abs(b.V);
                if (o != _orbit) v = -v;
                for (var n = 1; n < 60; n++)
                {
                    v = spd > 0 ? Math.Min(8, v + (v < 0 ? 2 : 1)) : Math.Max(0, v - 2);
                    var a = M.Smooth(x, y, Math.Atan2(y - first.Y, x - first.X) + o * (Math.PI / 2 - far), o);
                    x = M.Clamp(x + Math.Cos(a) * v, M.R, M.W - M.R);
                    y = M.Clamp(y + Math.Sin(a) * v, M.R, M.H - M.R);
                    if ((s.Time + n - first.Time) * first.Speed >= M.Hypot(x - first.X, y - first.Y)) break;
                }
                var d = _danger[WaveIndex(x, y, first)];
                LastWave = first;
                LastDanger[spd > 0 ? (o > 0 ? 0 : 1) : 2] = d;
                if (d < best) { best = d; pick = (o, spd); }
            }
            _orbit = pick.O;
            var move = M.Drive(b, Heading(_orbit), pick.Speed / 8.0);
            return new Cmd(move.Throttle, move.Turn, gt, fp);
        }

        var cruise = M.Drive(b, Heading(_orbit), 1);
        return new Cmd(cruise.Throttle, cruise.Turn, gt, fp);
    }
}`;

const CS_NEURO2=String.raw`// A surfer supplies a first answer; the evolved network adds corrections.
public sealed class Neuro2Brain : IBrain
{
    private const int Inputs = 22, Hidden = 10, Outputs = 4;
    private readonly SurferBrain _surf;
    private Target? _prev;
    private Shot? _shot;
    private int _turned, _side;

    public Neuro2Brain(Memory mem) => _surf = new SurferBrain(mem);

    public Cmd Tick(View b, Env s)
    {
        var t = b.Tgt;

        // Enemy fire: an energy drop between two scans that we did not cause and that is no wall crash.
        if (t != null && _prev != null && _prev.Id == t.Id && t.Time > _prev.Time && t.Time - _prev.Time <= 2)
        {
            var drop = _prev.E - t.E;
            var mine = b.MyHit != null && b.MyHit.Id == t.Id && s.Time - b.MyHit.Time <= 2;
            var crash = Math.Abs(_prev.V) > 2 && t.V == 0 && (t.X < M.R + 9 || t.X > M.W - M.R - 9 || t.Y < M.R + 9 || t.Y > M.H - M.R - 9);
            if (!mine && !crash && drop >= 0.099 && drop <= 3.001) _shot = new Shot(s.Time, drop, _prev.X, _prev.Y);
        }

        var accel = t != null && _prev != null && _prev.Id == t.Id ? M.Clamp((Math.Abs(t.V) - Math.Abs(_prev.V)) / 2, -1, 1) : 0;
        var abs = t != null ? Math.Atan2(t.Y - b.Y, t.X - b.X) : 0;
        var lat = t != null ? t.V * Math.Sin(t.Head - abs) : 0;
        if (Math.Abs(lat) > 0.5 && Math.Sign(lat) != _side) { _side = Math.Sign(lat); _turned = s.Time; }
        if (t != null) _prev = t;

        var view = b.Copy();
        view.Fired = _shot;
        var basic = _surf.Tick(view, s);
        var gun = _surf.LastGun;
        if (t == null || gun == null) return basic;

        var w = _surf.LastWave;
        var danger = _surf.LastDanger;
        var top = Math.Max(Math.Max(danger[0], danger[1]), Math.Max(danger[2], 0.001));
        var dist = M.Hypot(t.X - b.X, t.Y - b.Y);

        double Wall(double angle)
        {
            double c = Math.Cos(angle), n = Math.Sin(angle);
            var tx = c > 0 ? (M.W - b.X) / c : c < 0 ? -b.X / c : 1e4;
            var ty = n > 0 ? (M.H - b.Y) / n : n < 0 ? -b.Y / n : 1e4;
            return Math.Min(1, Math.Min(tx, ty) / 250);
        }

        double[] input =
        {
            gun.Gf, dist / 600, lat / 8, t.V * Math.Cos(t.Head - abs) / 8, b.V / 8, b.E / 100, t.E / 100,
            Wall(b.Head), Wall(b.Head + Math.PI),
            Math.Min(1, Math.Min(Math.Min(t.X, M.W - t.X), Math.Min(t.Y, M.H - t.Y)) / 200),
            w != null ? 1 : 0,
            w != null ? M.Clamp((M.Hypot(b.X - w.X, b.Y - w.Y) - (s.Time - w.Time) * w.Speed) / w.Speed / 40, 0, 1) : 1,
            w != null ? (20 - w.Speed) / 9 : 0,
            danger[0] / top, danger[1] / top, danger[2] / top, basic.Throttle, basic.Turn,
            Math.Min(1, (s.Time - _turned) / 60.0), accel,
            b.HitByTime is int h ? Math.Max(0, 1 - (s.Time - h) / 30.0) : 0,
            (s.AliveCount - 1) / 9.0
        };

        var o = Evaluate(input);
        var factor = M.Clamp(gun.Gf + 0.5 * o[2], -1, 1);
        var error = M.Wrap(gun.Abs + gun.Dir * factor * gun.Mea - b.Gun);
        var power = M.Clamp(gun.Power * (1 + 0.5 * o[3]), 0.1, 3);
        return new Cmd(M.Clamp(basic.Throttle + o[0], -1, 1), M.Clamp(basic.Turn + o[1], -1, 1),
            M.TurnTo(error, 20 * M.D), Math.Abs(error) < 0.07 ? power : 0);
    }

    private static double[] Evaluate(double[] input)
    {
        var k = 0;
        var hidden = new double[Hidden];
        for (var h = 0; h < Hidden; h++)
        {
            var sum = Weights[k++];
            for (var i = 0; i < Inputs; i++) sum += Weights[k++] * (float)input[i];
            hidden[h] = Math.Tanh(sum);
        }

        var output = new double[Outputs];
        for (var n = 0; n < Outputs; n++)
        {
            var sum = Weights[k++];
            for (var h = 0; h < Hidden; h++) sum += Weights[k++] * (float)hidden[h];
            output[n] = Math.Tanh(sum);
        }

        return output;
    }

    private static readonly double[] Weights =
    {
__WEIGHTS__
    };
}`;

const CS_SIMPLE={
'Sitting Duck':String.raw`public sealed class SittingDuckBrain : IBrain
{
    public Cmd Tick(View b, Env s) => new(0, 0, 0, 0);
}`,
'Spinner':String.raw`public sealed class SpinnerBrain : IBrain
{
    public Cmd Tick(View b, Env s)
    {
        if (b.Tgt == null) return new Cmd(0.6, 0.7, 1, 0);
        var a = M.Aim(b, b.Tgt, 1, false);
        return new Cmd(0.6, 0.7, M.TurnTo(a, 20 * M.D), Math.Abs(a) < 0.1 ? 1 : 0);
    }
}`,
'Rammer':String.raw`public sealed class RammerBrain : IBrain
{
    public Cmd Tick(View b, Env s)
    {
        var t = b.Tgt;
        if (t == null) return new Cmd(0, 0, 1, 0);
        var bearing = M.Wrap(Math.Atan2(t.Y - b.Y, t.X - b.X) - b.Head);
        var a = M.Aim(b, t, 2, false);
        var d = M.Hypot(t.X - b.X, t.Y - b.Y);
        return new Cmd(1, M.TurnTo(bearing, 10 * M.D), M.TurnTo(a, 20 * M.D), d < 150 && Math.Abs(a) < 0.15 ? 3 : 0);
    }
}`,
'Wall Hugger':String.raw`public sealed class WallHuggerBrain : IBrain
{
    private int _side;

    public Cmd Tick(View b, Env s)
    {
        var goals = new (double X, double Y)[] { (M.W - 50, 50), (M.W - 50, M.H - 50), (50, M.H - 50), (50, 50) };
        var g = goals[_side];
        if (M.Hypot(g.X - b.X, g.Y - b.Y) < 60) _side = (_side + 1) % 4;
        var bearing = M.Wrap(Math.Atan2(g.Y - b.Y, g.X - b.X) - b.Head);
        var a = b.Tgt != null ? M.Aim(b, b.Tgt, 1.5, false) : 1;
        return new Cmd(Math.Abs(bearing) < 0.8 ? 0.8 : 0.2, M.TurnTo(bearing, 8 * M.D), M.TurnTo(a, 20 * M.D),
            b.Tgt != null && Math.Abs(a) < 0.08 ? 1.5 : 0);
    }
}`,
'Strafer':String.raw`public sealed class StraferBrain : IBrain
{
    private int _dir = 1;

    public Cmd Tick(View b, Env s)
    {
        if (s.Rnd() < 0.03 || b.HitWall) _dir = -_dir;
        var t = b.Tgt;
        if (t == null) return new Cmd(_dir, 0, 1, 0);
        var bearing = M.Wrap(Math.Atan2(t.Y - b.Y, t.X - b.X) - b.Head + Math.PI / 2);
        var a = M.Aim(b, t, 1.2, true);
        return new Cmd(_dir, M.TurnTo(bearing, 8 * M.D), M.TurnTo(a, 20 * M.D), Math.Abs(a) < 0.08 ? 1.2 : 0);
    }
}`,
'GF Gunner':String.raw`public sealed class GfGunnerBrain : IBrain
{
    private readonly GfGun _gun;
    private int _dir = 1;

    public GfGunnerBrain(Memory mem) => _gun = new GfGun(mem);

    public Cmd Tick(View b, Env s)
    {
        var t = b.Tgt;
        var (gt, fp) = _gun.Tick(b, s);
        if (t == null) return new Cmd(0, 0, 1, 0);
        if (s.Rnd() < 0.05 || b.HitWall) _dir = -_dir;
        var move = M.Drive(b, M.Smooth(b.X, b.Y, Math.Atan2(b.Y - t.Y, b.X - t.X) + _dir * Math.PI / 2, _dir), 1);
        return new Cmd(move.Throttle, move.Turn, gt, fp);
    }
}`,
'MinRisk':String.raw`public sealed class MinRiskBrain : IBrain
{
    private (double X, double Y)? _goal;
    private readonly List<(double X, double Y)> _last = new();

    public Cmd Tick(View b, Env s)
    {
        var foes = b.Seen.Values.Where(f => s.Alive(f.Id) && s.Time - f.Time < 120).ToList();
        var t = b.Tgt;

        double Risk(double x, double y)
        {
            double r = 0;
            foreach (var f in foes)
            {
                double dx = f.X - x, dy = f.Y - y, d2 = dx * dx + dy * dy + 100;
                r += (f.E + 30) / 100 / d2 * (1 + Math.Abs(Math.Cos(Math.Atan2(y - b.Y, x - b.X) - Math.Atan2(dy, dx))));
            }
            foreach (var (cx, cy) in new[] { (0.0, 0.0), (M.W, 0.0), (0.0, M.H), (M.W, M.H) })
                r += 0.3 / ((cx - x) * (cx - x) + (cy - y) * (cy - y) + 100);
            foreach (var p in _last) r += 0.08 / ((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y) + 400);
            return r;
        }

        if (s.Time % 15 == 0)
        {
            _last.Add((b.X, b.Y));
            if (_last.Count > 5) _last.RemoveAt(0);
        }

        if (_goal == null || M.Hypot(_goal.Value.X - b.X, _goal.Value.Y - b.Y) < 25 || s.Time % 12 == 0)
        {
            var best = _goal is { } g ? Risk(g.X, g.Y) * 0.9 : 1e9;
            for (var i = 0; i < 24; i++)
            {
                var a = i / 24.0 * Math.PI * 2;
                var r = 90 + s.Rnd() * 110;
                double x = M.Clamp(b.X + Math.Cos(a) * r, 35, M.W - 35), y = M.Clamp(b.Y + Math.Sin(a) * r, 35, M.H - 35);
                var v = Risk(x, y);
                if (v < best) { best = v; _goal = (x, y); }
            }
        }

        var goal = _goal!.Value;
        var move = M.Drive(b, Math.Atan2(goal.Y - b.Y, goal.X - b.X), 1);
        if (t == null) return new Cmd(move.Throttle, move.Turn, 1, 0);
        var power = M.Hypot(t.X - b.X, t.Y - b.Y) < 200 ? 2.4 : 1.2;
        var err = M.Aim(b, t, power, true);
        return new Cmd(move.Throttle, move.Turn, M.TurnTo(err, 20 * M.D), Math.Abs(err) < 0.1 ? power : 0);
    }
}`};

const CS_ARENABOT=String.raw`// Translates the Tank Royale Bot API into the view the brain was written for.
public class __NAME__ : Bot
{
    private readonly Memory _memory = new(); // kept between rounds
    private readonly HashSet<int> _dead = new();
    private readonly Dictionary<int, int> _hurtAt = new();
    private readonly SortedDictionary<int, Target> _seen = new();
    private Target? _target, _scan;
    private Shot? _fired;
    private Hit? _myHit;
    private int? _hitBy;
    private bool _hitWall;
    private IBrain _brain = null!;

    private static void Main() => new __NAME__().Start();

    public override void Run()
    {
        _dead.Clear();
        _hurtAt.Clear();
        _seen.Clear();
        _target = _scan = null;
        _fired = null;
        _myHit = null;
        _hitBy = null;
        _hitWall = false;
        _brain = __BRAIN__;
        while (IsRunning)
        {
            Think();
            Go();
        }
    }

    public override void OnScannedBot(ScannedBotEvent e)
    {
        var bot = new Target(e.ScannedBotId, e.X, ArenaHeight - e.Y, e.Speed, -e.Direction * M.D, e.Energy, TurnNumber - 1);
        _seen[bot.Id] = bot;
        if (_scan == null || _scan.Time != bot.Time || Distance(bot) < Distance(_scan)) _scan = bot;
    }

    public override void OnBulletHit(BulletHitBotEvent e)
    {
        _myHit = new Hit(e.VictimId, TurnNumber - 1);
        _hurtAt[e.VictimId] = TurnNumber - 1;
    }

    public override void OnHitByBullet(HitByBulletEvent e) => _hitBy = TurnNumber - 1;

    public override void OnHitWall(HitWallEvent e) => _hitWall = true;

    public override void OnBotDeath(BotDeathEvent e)
    {
        _dead.Add(e.VictimId);
        if (_target?.Id == e.VictimId) _target = null;
    }

    private void TakeScan()
    {
        var seen = _scan;
        var old = _target;
        _scan = null;
        if (seen == null || _dead.Contains(seen.Id)) return;
        if (old != null && old.Id == seen.Id && seen.Time - old.Time <= 2 && seen.Time - _hurtAt.GetValueOrDefault(seen.Id, -1000) > 2)
        {
            var drop = old.E - seen.E;
            if (drop >= 0.099 && drop <= 3.001) _fired = new Shot(seen.Time, drop, old.X, old.Y);
        }
        _target = seen;
    }

    public void Think()
    {
        TakeScan();
        var view = new View
        {
            X = X, Y = ArenaHeight - Y, V = Speed, Head = -Direction * M.D, Gun = -GunDirection * M.D,
            Radar = -RadarDirection * M.D, Heat = GunHeat, E = Energy, HitWall = _hitWall,
            Tgt = _target, Seen = _seen, Fired = _fired, HitByTime = _hitBy, MyHit = _myHit
        };
        var env = new Env { Time = TurnNumber, Alive = id => !_dead.Contains(id), AliveCount = EnemyCount + 1 };
        var c = _brain.Tick(view, env);
        _hitWall = false;

        double body = M.Clamp(c.Turn, -1, 1) * (10 - 0.75 * Math.Abs(Speed)), gun = M.Clamp(c.Gun, -1, 1) * 20;

        // Tank Royale turns are counter-clockwise, hence the minus signs.
        TargetSpeed = M.Clamp(c.Throttle, -1, 1) * 8;
        TurnRate = -body;
        GunTurnRate = -gun;
        RadarTurnRate = -RadarLock(view, (body + gun) * M.D) / M.D;

        if (c.Fire > 0 && GunHeat <= 0 && Energy > 0.2) SetFire(Math.Min(M.Clamp(c.Fire, 0.1, 3), Energy - 0.1));
    }

    // Sweep until a target is found, then keep the radar on it. In melee, sweep around now and then.
    private double RadarLock(View b, double carried)
    {
        var want = 45 * M.D + carried;
        var sweep = EnemyCount > 1 && TurnNumber % 40 < 8;
        if (b.Tgt != null && !sweep && TurnNumber - b.Tgt.Time < 3)
        {
            var a = M.Wrap(Math.Atan2(b.Tgt.Y - b.Y, b.Tgt.X - b.X) - b.Radar);
            want = a + (a < 0 ? -0.25 : 0.25);
        }
        return M.Clamp(want - carried, -45 * M.D, 45 * M.D);
    }

    private double Distance(Target t) => M.Hypot(t.X - X, t.Y - (ArenaHeight - Y));
}`;

const CS_BRAINS={
'Sitting Duck':['new SittingDuckBrain()',[]],'Spinner':['new SpinnerBrain()',[]],'Rammer':['new RammerBrain()',[]],
'Wall Hugger':['new WallHuggerBrain()',[]],'Strafer':['new StraferBrain()',[]],
'WaveSurfer':['new SurferBrain(_memory)',[CS_GUN,CS_SURF]],'GF Gunner':['new GfGunnerBrain(_memory)',[CS_GUN]],
'MinRisk':['new MinRiskBrain()',[]],'NeuroBot 2':['new Neuro2Brain(_memory)',[CS_GUN,CS_SURF,CS_NEURO2]]};
function csWeights(w){const rows=[],a=Array.from(w,v=>String(Number(v)));for(let i=0;i<a.length;i+=6)rows.push('        '+a.slice(i,i+6).join(', ')+',');return rows.join('\n')}
function csBot(bot,weights){const[make,parts]=CS_BRAINS[bot],cls=bot.replace(/ /g,'');
  const code=['using System;\nusing System.Collections.Generic;\nusing System.Linq;\nusing Robocode.TankRoyale.BotApi;\nusing Robocode.TankRoyale.BotApi.Events;\n\n// '+bot+', exported from NeuroBots Arena.',
    CS_ARENABOT.replace(/__NAME__/g,cls).replace('__BRAIN__',make),...parts,CS_SIMPLE[bot],CS_COMMON].filter(Boolean).join('\n\n')+'\n';
  return weights?code.replace('__WEIGHTS__',()=>csWeights(weights)):code}

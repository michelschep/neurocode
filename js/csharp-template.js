const CS_TEMPLATE=String.raw`using System;
using System.Collections.Generic;
using Robocode.TankRoyale.BotApi;
using Robocode.TankRoyale.BotApi.Events;

// NeuroBot, exported from NeuroBots Arena (generation __GEN__).
// Network: 18 inputs, 12 hidden, 5 outputs (tanh).
public class NeuroBot : Bot
{
    private const int Inputs = 18, Hidden = 12, Outputs = 5;

    private static readonly double[] W =
    {
__WEIGHTS__
    };

    // Arena coordinates: y points down and angles are clockwise radians.
    private sealed record Target(int Id, double X, double Y, double V, double Head, double Energy, int Turn);

    private Target? _target;
    private int _shotTurn = -1000;
    private readonly Dictionary<int, int> _hurtAt = new();

    private static void Main() => new NeuroBot().Start();

    public override void Run()
    {
        _target = null;
        _shotTurn = -1000;
        _hurtAt.Clear();
        while (IsRunning)
        {
            Think();
            Go();
        }
    }

    public override void OnScannedBot(ScannedBotEvent e)
    {
        var seen = new Target(e.ScannedBotId, e.X, ArenaHeight - e.Y, e.Speed, -ToRad(e.Direction), e.Energy, TurnNumber);
        var old = _target;

        if (old != null && old.Id != seen.Id && TurnNumber - old.Turn <= 2 && Distance(old) <= Distance(seen))
            return;

        if (old != null && old.Id == seen.Id && TurnNumber - old.Turn <= 2
            && TurnNumber - _hurtAt.GetValueOrDefault(seen.Id, -1000) > 2)
        {
            var drop = old.Energy - seen.Energy;
            if (drop >= 0.099 && drop <= 3.001) _shotTurn = TurnNumber;
        }

        _target = seen;
    }

    public override void OnBulletHit(BulletHitBotEvent e) => _hurtAt[e.VictimId] = TurnNumber;

    public override void OnBotDeath(BotDeathEvent e)
    {
        if (_target?.Id == e.VictimId) _target = null;
    }

    public void Think()
    {
        double x = X, y = ArenaHeight - Y;
        double head = -ToRad(Direction), gun = -ToRad(GunDirection), radar = -ToRad(RadarDirection);
        var t = _target;
        double age = 99, d = 800, gunError = 0, bodyBearing = 0, lateral = 0, approach = 0, enemyEnergy = 100, radarError = 0;

        if (t != null)
        {
            age = TurnNumber - t.Turn + 1;
            var a = Math.Atan2(t.Y - y, t.X - x);
            d = Distance(t);
            gunError = Wrap(a - gun);
            bodyBearing = Wrap(a - head);
            radarError = Wrap(a - radar);
            lateral = t.V * Math.Sin(t.Head - a) / 8;
            approach = t.V * Math.Cos(t.Head - a) / 8;
            enemyEnergy = t.Energy;
        }

        double[] input =
        {
            gunError / Math.PI, Math.Tanh(gunError * 6), Math.Sin(bodyBearing), Math.Cos(bodyBearing),
            d / 600, lateral, approach, Speed / 8, GunHeat > 0 ? 0 : 1, Energy / 100, enemyEnergy / 100,
            Wall(x, y, head), Wall(x, y, head + Math.PI), Wall(x, y, head + Math.PI / 2),
            Math.Min(1, age / 20), Math.Sin(TurnNumber / 12.0),
            t != null ? Math.Tanh(radarError * 4) : 0,
            Math.Max(0, 1 - (TurnNumber - _shotTurn + 1) / 30.0)
        };

        var o = Evaluate(input);

        // Tank Royale turns are counter-clockwise, hence the minus signs.
        TargetSpeed = o[0] * 8;
        TurnRate = -o[1] * (10 - 0.75 * Math.Abs(Speed));
        GunTurnRate = -o[2] * 20;
        RadarTurnRate = -o[4] * 45;

        if (o[3] > 0 && GunHeat <= 0 && Energy > 0.2)
            SetFire(Math.Min(0.1 + o[3] * 2.9, Energy - 0.1));
    }

    private static double[] Evaluate(double[] input)
    {
        var k = 0;
        var hidden = new double[Hidden];
        for (var h = 0; h < Hidden; h++)
        {
            var sum = W[k++];
            for (var i = 0; i < Inputs; i++) sum += W[k++] * input[i];
            hidden[h] = Math.Tanh(sum);
        }

        var output = new double[Outputs];
        for (var n = 0; n < Outputs; n++)
        {
            var sum = W[k++];
            for (var h = 0; h < Hidden; h++) sum += W[k++] * hidden[h];
            output[n] = Math.Tanh(sum);
        }

        return output;
    }

    private double Distance(Target t) => Math.Sqrt(Math.Pow(t.X - X, 2) + Math.Pow(t.Y - (ArenaHeight - Y), 2));

    private double Wall(double x, double y, double angle)
    {
        double c = Math.Cos(angle), s = Math.Sin(angle);
        var tx = c > 0 ? (ArenaWidth - x) / c : c < 0 ? -x / c : 1e4;
        var ty = s > 0 ? (ArenaHeight - y) / s : s < 0 ? -y / s : 1e4;
        return Math.Min(1, Math.Min(tx, ty) / 250);
    }

    private static double ToRad(double degrees) => degrees * Math.PI / 180;

    private static double Wrap(double a)
    {
        a %= 2 * Math.PI;
        if (a > Math.PI) a -= 2 * Math.PI;
        if (a < -Math.PI) a += 2 * Math.PI;
        return a;
    }
}
`;

from django.db import models


class WeatherForecast(models.Model):
    nx = models.PositiveSmallIntegerField()
    ny = models.PositiveSmallIntegerField()
    base_date = models.DateField()
    base_time = models.TimeField()
    fcst_date = models.DateField()
    fcst_time = models.TimeField()
    tmp = models.FloatField()
    pop = models.PositiveSmallIntegerField()
    pty = models.PositiveSmallIntegerField()
    sky = models.PositiveSmallIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["nx", "ny", "base_date", "base_time", "fcst_date", "fcst_time"],
                name="unique_hourly_forecast",
            )
        ]
        indexes = [models.Index(fields=["nx", "ny", "fcst_date"])]

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("places", "0002_place_tags")]

    operations = [
        migrations.AddField(
            model_name="place",
            name="photo_urls",
            field=models.JSONField(blank=True, default=list),
        ),
    ]

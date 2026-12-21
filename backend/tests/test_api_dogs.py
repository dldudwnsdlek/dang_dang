import pytest

from dogs.models import Dog, size_class_of

BASE = "/api/v1/dogs/"


# region: test_dogs
@pytest.mark.parametrize(
    "kg, expected",
    [
        ("0.5", "small"),
        ("9.9", "small"),
        ("10.0", "medium"),
        ("24.9", "medium"),
        ("25.0", "large"),
        ("99.9", "large"),
    ],
)
def test_크기_구분_경계값(kg, expected):
    assert size_class_of(kg) == expected


def test_보리_15kg을_등록하면_중형이고_몸무게는_글자로_온다(jihyun_api):
    res = jihyun_api.post(
        BASE,
        {
            "name": "보리",
            "weight_kg": 15.0,
            "breed": "믹스",
            "profile": {"age": 3, "personality": "활발함"},
        },
        format="json",
    )
    assert res.status_code == 201
    assert res.data["size_class"] == "medium" and res.data["weight_kg"] == "15.0"


def test_가입_화면처럼_이름과_몸무게만_보내도_등록된다(jihyun_api):
    # 회원가입 화면은 견종과 소개 없이 이름·몸무게만 받아 빈 값으로 보낸다.
    res = jihyun_api.post(
        BASE,
        {"name": "코코", "weight_kg": 4.5, "breed": "", "profile": {}},
        format="json",
    )
    assert res.status_code == 201
    assert res.data["size_class"] == "small" and res.data["weight_kg"] == "4.5"


def test_몸무게가_범위를_벗어나면_400_WEIGHT_OUT_OF_RANGE(jihyun_api):
    for kg in (0.4, 100):
        res = jihyun_api.post(BASE, {"name": "콩이", "weight_kg": kg}, format="json")
        assert res.status_code == 400 and res.data["code"] == "WEIGHT_OUT_OF_RANGE"


def test_클라이언트가_크기를_보내도_서버가_계산한다(jihyun_api):
    res = jihyun_api.post(
        BASE, {"name": "콩이", "weight_kg": 5, "size_class": "large"}, format="json"
    )
    assert res.data["size_class"] == "small"


def test_11번째_등록은_400_DOG_LIMIT(jihyun_api, jihyun):
    for i in range(10):
        Dog.objects.create(owner=jihyun, name=f"d{i}", weight_kg=5)
    res = jihyun_api.post(BASE, {"name": "열한째", "weight_kg": 5}, format="json")
    assert res.status_code == 400 and res.data["code"] == "DOG_LIMIT"


def test_몸무게를_고치면_크기도_다시_계산(jihyun_api, jihyun):
    dog = Dog.objects.create(owner=jihyun, name="콩이", weight_kg=5)
    res = jihyun_api.patch(f"{BASE}{dog.id}/", {"weight_kg": 12}, format="json")
    assert res.status_code == 200 and res.data["size_class"] == "medium"


# endregion


# region: test_owner_example
def test_목록에는_내_강아지만_나온다(jihyun_api, teo, jihyun):
    Dog.objects.create(owner=jihyun, name="콩이", weight_kg=5)
    Dog.objects.create(owner=teo, name="단비", weight_kg=27)
    res = jihyun_api.get(BASE)
    assert res.data["count"] == 1 and res.data["results"][0]["name"] == "콩이"


def test_남의_강아지는_403_NOT_OWNER(jihyun_api, teo):
    danbi = Dog.objects.create(owner=teo, name="단비", weight_kg=27)
    for call in (jihyun_api.get, jihyun_api.delete):
        res = call(f"{BASE}{danbi.id}/")
        assert res.status_code == 403 and res.data["code"] == "NOT_OWNER"
    assert jihyun_api.patch(f"{BASE}{danbi.id}/", {"name": "x"}, format="json").status_code == 403
    danbi.refresh_from_db()
    assert danbi.name == "단비"


# endregion


# region: test_dog_owner
def test_없는_강아지는_404_DOG_NOT_FOUND(jihyun_api):
    res = jihyun_api.get(f"{BASE}9999/")
    assert res.status_code == 404 and res.data["code"] == "DOG_NOT_FOUND"


def test_로그인하지_않으면_401(api, db):
    assert api.get(BASE).status_code == 401


def test_계약에_없는_PUT은_405(jihyun_api, jihyun):
    dog = Dog.objects.create(owner=jihyun, name="콩이", weight_kg=5)
    assert (
        jihyun_api.put(f"{BASE}{dog.id}/", {"name": "x", "weight_kg": 5}, format="json").status_code
        == 405
    )


def test_삭제는_204(jihyun_api, jihyun):
    dog = Dog.objects.create(owner=jihyun, name="콩이", weight_kg=5)
    assert jihyun_api.delete(f"{BASE}{dog.id}/").status_code == 204
    assert not Dog.objects.filter(pk=dog.pk).exists()


# endregion

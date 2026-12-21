from rest_framework.permissions import BasePermission


# region: permissions
class IsOwner(BasePermission):
    """내 것만 만질 수 있게. 남의 것이면 403 NOT_OWNER."""

    message = "내 것이 아니에요."
    code = "NOT_OWNER"

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "owner", None) or getattr(obj, "author", None)
        return owner == request.user


# endregion

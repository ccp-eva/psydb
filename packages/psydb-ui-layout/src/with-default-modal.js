import React from 'react';
import { Modal } from 'react-bootstrap';
import { useI18N } from '@mpieva/psydb-ui-contexts';

const WithDefaultModal = (options) => (ps) => {
    var {
        Component,
        Body,
        size,
        className = 'team-modal',
        backdropClassName = 'team-modal-backdrop',

        bodyClassName = 'bg-light',

        title: optionsTitle,
        forceShow,
        backdrop, keyboard,
    } = options;

    var {
        show,
        onHide,
        modalPayloadData,
        modalSize: propsModalSize,
        propsTitle,
    } = ps;

    var [{ translate }] = useI18N();
    if (forceShow) {
        show = true;
    }

    if (!show) {
        return <Modal show={ show } onHide={ onHide } />
    }

    if (optionsTitle) {
        var shouldTranslate = true;
        if (typeof optionsTitle === 'function') {
            optionsTitle = optionsTitle(ps);
            shouldTranslate = false
        }
        if (shouldTranslate) {
            optionsTitle = translate(optionsTitle);
        }
    }

    var { title: modalPayloadTitle } = modalPayloadData || {};
    var title = modalPayloadTitle || propsTitle || optionsTitle;

    var renderedContent = (
        Body
        ? (
            <Modal.Body className={ bodyClassName }>
                <Body { ...ps } />
            </Modal.Body>
        )
        : <Component { ...ps } />
    );

    return (
        <Modal { ...({
            show,
            onHide,
            size: propsModalSize || size,
            className,
            backdropClassName,
            ...(backdrop !== undefined && { backdrop }),
            ...(keyboard !== undefined && { keyboard }),
        }) }>
            <Modal.Header>
                <Modal.Title>{ title }</Modal.Title>
            </Modal.Header>
            { renderedContent }
        </Modal>
    )
}

export default WithDefaultModal
